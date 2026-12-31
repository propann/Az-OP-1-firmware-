// Donner un symbole Ghidra aux blocs internes appeles directement et de facon repetee.
// Args: <plan.tsv> <rapport.json>
// Plan: address<TAB>expected_calls<TAB>container_entry<TAB>expected_body_bytes<TAB>name
//@category Blackfin

import ghidra.app.script.GhidraScript;
import ghidra.program.model.address.Address;
import ghidra.program.model.address.AddressSet;
import ghidra.program.model.listing.Function;
import ghidra.program.model.listing.Instruction;
import ghidra.program.model.mem.MemoryBlock;
import ghidra.program.model.symbol.Reference;
import ghidra.program.model.symbol.ReferenceIterator;
import java.io.File;
import java.io.PrintWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.List;

public class PromoteSharedCallTargets extends GhidraScript {
    private static class Candidate {
        Address target;
        Address containerEntry;
        int expectedCalls;
        long expectedBodyBytes;
        String name;
        Function container;
        AddressSet originalBody;
        Function created;
        int actualCalls;
        String error;
    }

    private static String hex(Address address) {
        return "0x" + Long.toHexString(address.getOffset());
    }

    private static String json(String value) {
        if (value == null) return "null";
        return "\"" + value.replace("\\", "\\\\").replace("\"", "\\\"")
                .replace("\n", "\\n").replace("\r", "\\r") + "\"";
    }

    @Override
    protected void run() throws Exception {
        String[] args = getScriptArgs();
        if (args.length != 2) throw new IllegalArgumentException("usage: plan.tsv report.json");
        List<Candidate> candidates = new ArrayList<>();
        for (String line : Files.readAllLines(new File(args[0]).toPath(), StandardCharsets.UTF_8)) {
            if (line.trim().isEmpty() || line.startsWith("address\t")) continue;
            String[] fields = line.split("\\t", -1);
            if (fields.length != 5) throw new IllegalArgumentException("ligne invalide: " + line);
            Candidate candidate = new Candidate();
            candidate.target = toAddr(Long.parseUnsignedLong(fields[0], 16));
            candidate.expectedCalls = Integer.parseInt(fields[1]);
            candidate.containerEntry = toAddr(Long.parseUnsignedLong(fields[2], 16));
            candidate.expectedBodyBytes = Long.parseLong(fields[3]);
            candidate.name = fields[4];
            candidates.add(candidate);
        }
        if (candidates.isEmpty()) throw new IllegalArgumentException("plan vide");

        int before = currentProgram.getFunctionManager().getFunctionCount();
        for (Candidate candidate : candidates) {
            MemoryBlock block = currentProgram.getMemory().getBlock(candidate.target);
            if (block == null || !block.isExecute())
                throw new IllegalStateException(hex(candidate.target) + ": cible non executable");
            candidate.container = getFunctionAt(candidate.containerEntry);
            if (candidate.container == null)
                throw new IllegalStateException(hex(candidate.containerEntry) + ": fonction conteneur absente");
            if (getFunctionAt(candidate.target) != null)
                throw new IllegalStateException(hex(candidate.target) + ": fonction deja presente");
            if (getFunctionContaining(candidate.target) != candidate.container)
                throw new IllegalStateException(hex(candidate.target) + ": conteneur inattendu");
            Instruction instruction = currentProgram.getListing().getInstructionAt(candidate.target);
            if (instruction == null)
                throw new IllegalStateException(hex(candidate.target) + ": instruction absente");
            ReferenceIterator references = currentProgram.getReferenceManager().getReferencesTo(candidate.target);
            while (references.hasNext()) {
                Reference reference = references.next();
                if (reference.getReferenceType().isCall()) candidate.actualCalls++;
            }
            if (candidate.actualCalls != candidate.expectedCalls)
                throw new IllegalStateException(hex(candidate.target) + ": " + candidate.actualCalls
                        + " appels directs, " + candidate.expectedCalls + " attendus");
            candidate.originalBody = new AddressSet(candidate.container.getBody());
        }

        List<Candidate> applied = new ArrayList<>();
        String failure = null;
        for (Candidate candidate : candidates) {
            try {
                candidate.created = createFunction(candidate.target, candidate.name);
                if (candidate.created == null || !candidate.created.getEntryPoint().equals(candidate.target))
                    throw new IllegalStateException("createFunction a echoue");
                if (candidate.created.getBody().getNumAddresses() != candidate.expectedBodyBytes)
                    throw new IllegalStateException("taille du corps " + candidate.created.getBody().getNumAddresses()
                            + " != " + candidate.expectedBodyBytes);
                if (candidate.container.getBody().intersects(candidate.created.getBody()))
                    throw new IllegalStateException("corps des fonctions chevauchants");
                if (candidate.container.getBody().getNumAddresses() >= candidate.originalBody.getNumAddresses())
                    throw new IllegalStateException("le corps conteneur n'a pas ete reduit");
                applied.add(candidate);
            } catch (Exception error) {
                candidate.error = error.getClass().getSimpleName() + ": " + error.getMessage();
                failure = hex(candidate.target) + ": " + candidate.error;
                break;
            }
        }
        boolean rolledBack = failure != null;
        if (rolledBack) {
            for (int i = applied.size() - 1; i >= 0; i--) {
                Candidate candidate = applied.get(i);
                currentProgram.getFunctionManager().removeFunction(candidate.target);
                candidate.container.setBody(candidate.originalBody);
            }
            for (Candidate candidate : candidates) {
                if (candidate.created != null && !applied.contains(candidate)) {
                    currentProgram.getFunctionManager().removeFunction(candidate.target);
                    candidate.container.setBody(candidate.originalBody);
                }
            }
        }

        StringBuilder rows = new StringBuilder();
        for (Candidate candidate : candidates) {
            if (rows.length() > 0) rows.append(",\n");
            long oldSize = candidate.originalBody.getNumAddresses();
            long newSize = rolledBack ? oldSize : candidate.container.getBody().getNumAddresses();
            long newFunctionSize = rolledBack || candidate.created == null
                    ? 0 : candidate.created.getBody().getNumAddresses();
            rows.append("    {\"address\":").append(json(hex(candidate.target)))
                    .append(",\"name\":").append(json(candidate.name))
                    .append(",\"container\":").append(json(hex(candidate.containerEntry)))
                    .append(",\"expected_calls\":").append(candidate.expectedCalls)
                    .append(",\"actual_calls\":").append(candidate.actualCalls)
                    .append(",\"container_body_before\":").append(oldSize)
                    .append(",\"container_body_after\":").append(newSize)
                    .append(",\"new_function_body\":").append(newFunctionSize)
                    .append(",\"created\":").append(!rolledBack && candidate.created != null)
                    .append(",\"error\":").append(json(candidate.error)).append("}");
        }
        int after = currentProgram.getFunctionManager().getFunctionCount();
        File report = new File(args[1]);
        File parent = report.getParentFile();
        if (parent != null) parent.mkdirs();
        try (PrintWriter out = new PrintWriter(report, StandardCharsets.UTF_8)) {
            out.println("{\"functions_before\":" + before + ",\"functions_after\":" + after
                    + ",\"promoted\":" + (rolledBack ? 0 : applied.size())
                    + ",\"rolled_back\":" + rolledBack + ",\"failure\":" + json(failure)
                    + ",\"entries\":[\n" + rows + "\n]}");
        }
        println("PromoteSharedCallTargets: functions=" + before + "->" + after
                + " promoted=" + (rolledBack ? 0 : applied.size()) + " rolled_back=" + rolledBack);
        if (rolledBack) throw new IllegalStateException(failure);
    }
}
