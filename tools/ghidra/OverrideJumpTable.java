// Installe un remplacement Ghidra pour une table validee par recover_jump_tables.py.
// Args: <plan.tsv> <rapport.json> [fixup-body]
//@category Blackfin

import ghidra.app.script.GhidraScript;
import ghidra.app.cmd.function.CreateFunctionCmd;
import ghidra.program.model.address.Address;
import ghidra.program.model.address.AddressSet;
import ghidra.program.model.listing.Function;
import ghidra.program.model.listing.Instruction;
import ghidra.program.model.mem.MemoryBlock;
import ghidra.program.model.pcode.JumpTable;
import ghidra.program.model.symbol.RefType;
import ghidra.program.model.symbol.Reference;
import ghidra.program.model.symbol.SourceType;

import java.io.File;
import java.io.PrintWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.LinkedHashSet;

public class OverrideJumpTable extends GhidraScript {
    @Override
    protected void run() throws Exception {
        String[] args = getScriptArgs();
        if (args.length < 2 || args.length > 3)
            throw new IllegalArgumentException("usage: plan.tsv report.json [fixup-body]");
        boolean fixupBody = args.length == 3 && args[2].equals("fixup-body");
        if (args.length == 3 && !fixupBody)
            throw new IllegalArgumentException("option attendue: fixup-body");
        ArrayList<String> lines = new ArrayList<>(
            Files.readAllLines(new File(args[0]).toPath(), StandardCharsets.UTF_8));
        Address site = null;
        Address sourceEntry = null;
        ArrayList<Address> destinations = new ArrayList<>();
        int expectedIndex = 0;
        for (String line : lines) {
            if (line.trim().isEmpty() || line.startsWith("site\t")) continue;
            String[] fields = line.split("\t", -1);
            if (fields.length != 5) throw new IllegalArgumentException("ligne invalide: " + line);
            Address rowSite = toAddr(Long.parseUnsignedLong(fields[0], 16));
            Address rowSource = toAddr(Long.parseUnsignedLong(fields[1], 16));
            Address target = toAddr(Long.parseUnsignedLong(fields[4], 16));
            if (site == null) {
                site = rowSite;
                sourceEntry = rowSource;
            }
            if (!site.equals(rowSite) || !sourceEntry.equals(rowSource)) {
                throw new IllegalArgumentException("le plan doit decrire une seule table et fonction");
            }
            int index = Integer.parseInt(fields[3]);
            if (index != expectedIndex++) {
                throw new IllegalArgumentException("indices du plan non contigus ou non tries");
            }
            MemoryBlock block = currentProgram.getMemory().getBlock(target);
            if (block == null || !block.isExecute()) {
                throw new IllegalStateException("cible non executable: " + target);
            }
            // L'ordre represente les indices du dispatch. Garder les doublons:
            // deux indices peuvent volontairement viser le meme bloc.
            destinations.add(target);
        }
        if (site == null || destinations.isEmpty()) throw new IllegalArgumentException("plan vide");

        Function source = getFunctionAt(sourceEntry);
        if (source == null) throw new IllegalStateException("fonction source absente: " + sourceEntry);
        Instruction instruction = currentProgram.getListing().getInstructionAt(site);
        if (instruction == null || !instruction.getFlowType().isComputed()
                || !instruction.getFlowType().isJump()) {
            throw new IllegalStateException("site de saut calcule absent: " + site);
        }
        AddressSet bodyBefore = new AddressSet(source.getBody());
        int refsBefore = 0;
        for (Reference reference : currentProgram.getReferenceManager().getReferencesFrom(site)) {
            if (reference.getReferenceType().isComputed() && reference.getReferenceType().isJump()) refsBefore++;
        }

        ArrayList<Reference> referencesAdded = new ArrayList<>();
        if (fixupBody) {
            Instruction jump = currentProgram.getListing().getInstructionAt(site);
            for (Address target : new LinkedHashSet<>(destinations)) {
                boolean exists = false;
                for (Reference reference : currentProgram.getReferenceManager().getReferencesFrom(site)) {
                    if (reference.getToAddress().equals(target)
                            && reference.getReferenceType().isComputed()
                            && reference.getReferenceType().isJump()) {
                        exists = true;
                        break;
                    }
                }
                if (!exists) {
                    jump.addOperandReference(0, target, RefType.COMPUTED_JUMP, SourceType.USER_DEFINED);
                    for (Reference reference : currentProgram.getReferenceManager().getReferencesFrom(site)) {
                        if (reference.getToAddress().equals(target)
                                && reference.getReferenceType().isComputed()
                                && reference.getReferenceType().isJump()) {
                            referencesAdded.add(reference);
                            break;
                        }
                    }
                }
            }
        }
        JumpTable table = new JumpTable(site, destinations, true, 0);
        table.writeOverride(source);
        if (fixupBody) CreateFunctionCmd.fixupFunctionBody(currentProgram, source, monitor);

        int refsAfter = 0;
        for (Reference reference : currentProgram.getReferenceManager().getReferencesFrom(site)) {
            if (reference.getReferenceType().isComputed() && reference.getReferenceType().isJump()) refsAfter++;
        }
        AddressSet bodyAfter = new AddressSet(source.getBody());
        File report = new File(args[1]);
        File parent = report.getParentFile();
        if (parent != null) parent.mkdirs();
        try (PrintWriter out = new PrintWriter(report, StandardCharsets.UTF_8)) {
            out.println("{\"site\":\"0x" + Long.toHexString(site.getOffset()) +
                "\",\"source\":\"0x" + Long.toHexString(sourceEntry.getOffset()) +
                "\",\"targets\":" + destinations.size() +
                ",\"references_before\":" + refsBefore +
                ",\"references_after\":" + refsAfter +
                ",\"references_added\":" + referencesAdded.size() +
                ",\"body_bytes_before\":" + bodyBefore.getNumAddresses() +
                ",\"body_bytes_after\":" + bodyAfter.getNumAddresses() +
                ",\"fixup_body\":" + fixupBody +
                ",\"override_written\":true}");
        }
        println("OverrideJumpTable: site=" + site + " case_entries=" + destinations.size() +
                " refs=" + refsBefore + "->" + refsAfter + " body=" +
                bodyBefore.getNumAddresses() + "->" + bodyAfter.getNumAddresses());
    }
}
