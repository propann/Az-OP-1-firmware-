// Creer les fonctions candidates par des CALL directs de sources connues.
// Args: <candidates.tsv> <report.json> [required-mnemonic]
//@category Blackfin

import ghidra.app.script.GhidraScript;
import ghidra.program.model.address.Address;
import ghidra.program.model.listing.Function;
import ghidra.program.model.listing.Instruction;
import ghidra.program.model.mem.MemoryBlock;

import java.io.PrintWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.io.File;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

public class SeedFunctions extends GhidraScript {
    private static String json(String value) {
        if (value == null) return "null";
        return "\"" + value.replace("\\", "\\\\").replace("\"", "\\\"")
            .replace("\n", "\\n").replace("\r", "\\r").replace("\t", "\\t") + "\"";
    }

    @Override
    protected void run() throws Exception {
        String[] args = getScriptArgs();
        if (args.length < 2 || args.length > 3) {
            throw new IllegalArgumentException("usage: candidates.tsv report.json [required-mnemonic]");
        }
        String requiredMnemonic = args.length == 3 ? args[2].toUpperCase(java.util.Locale.ROOT) : null;
        List<String> lines = Files.readAllLines(new File(args[0]).toPath(), StandardCharsets.UTF_8);
        int before = currentProgram.getFunctionManager().getFunctionCount();
        int existing = 0, containing = 0, nonexecutable = 0, undecodable = 0;
        int created = 0, failed = 0, seen = 0, mnemonicMismatches = 0;
        boolean cancelled = false;
        List<String> failures = new ArrayList<>();
        Map<String, Integer> mnemonics = new TreeMap<>();

        for (String line : lines) {
            if (line.trim().isEmpty()) continue;
            if (monitor.isCancelled()) { cancelled = true; break; }
            seen++;
            String addressText = line.split("\\t", -1)[0];
            long value;
            try {
                value = Long.parseUnsignedLong(addressText, 16);
            } catch (NumberFormatException error) {
                failed++;
                if (failures.size() < 50) failures.add(addressText + ": invalid hex");
                continue;
            }
            Address entry = toAddr(value);
            String address = Long.toHexString(value);
            try {
                if (getFunctionAt(entry) != null) { existing++; continue; }
                if (getFunctionContaining(entry) != null) {
                    containing++;
                    if (failures.size() < 50) failures.add(address + ": inside existing function");
                    continue;
                }
                MemoryBlock block = currentProgram.getMemory().getBlock(entry);
                if (block == null || !block.isExecute()) { nonexecutable++; continue; }
                disassemble(entry);
                Instruction instruction = currentProgram.getListing().getInstructionAt(entry);
                if (instruction == null) {
                    undecodable++;
                    if (failures.size() < 50) failures.add(address + ": undecodable");
                    continue;
                }
                String mnemonic = instruction.getMnemonicString();
                if (requiredMnemonic != null && !mnemonic.equalsIgnoreCase(requiredMnemonic)) {
                    mnemonicMismatches++;
                    if (failures.size() < 50) {
                        failures.add(address + ": mnemonic " + mnemonic + " != " + requiredMnemonic);
                    }
                    continue;
                }
                mnemonics.merge(mnemonic, 1, Integer::sum);
                Function function = createFunction(entry, "guided_" + address);
                if (function == null) {
                    failed++;
                    if (failures.size() < 50) failures.add(address + ": createFunction returned null");
                } else {
                    created++;
                }
            } catch (Exception error) {
                failed++;
                if (failures.size() < 50) {
                    failures.add(address + ": " + error.getClass().getSimpleName() + ": " + error.getMessage());
                }
            }
        }
        int after = currentProgram.getFunctionManager().getFunctionCount();
        StringBuilder mnemonicJson = new StringBuilder("{");
        boolean first = true;
        for (Map.Entry<String, Integer> entry : mnemonics.entrySet()) {
            if (!first) mnemonicJson.append(",");
            first = false;
            mnemonicJson.append(json(entry.getKey())).append(":").append(entry.getValue());
        }
        mnemonicJson.append("}");
        StringBuilder failureJson = new StringBuilder("[");
        for (int i = 0; i < failures.size(); i++) {
            if (i > 0) failureJson.append(",");
            failureJson.append(json(failures.get(i)));
        }
        failureJson.append("]");
        String report = "{\n" +
            "  \"candidates_lines\": " + lines.size() + ",\n" +
            "  \"candidates_seen\": " + seen + ",\n" +
            "  \"functions_before\": " + before + ",\n" +
            "  \"functions_after\": " + after + ",\n" +
            "  \"created\": " + created + ",\n" +
            "  \"already_existing\": " + existing + ",\n" +
            "  \"inside_existing_function\": " + containing + ",\n" +
            "  \"nonexecutable_or_unmapped\": " + nonexecutable + ",\n" +
            "  \"undecodable\": " + undecodable + ",\n" +
            "  \"failed\": " + failed + ",\n" +
            "  \"mnemonic_mismatches\": " + mnemonicMismatches + ",\n" +
            "  \"required_mnemonic\": " + json(requiredMnemonic) + ",\n" +
            "  \"cancelled\": " + cancelled + ",\n" +
            "  \"target_mnemonics\": " + mnemonicJson + ",\n" +
            "  \"failures\": " + failureJson + "\n" +
            "}\n";
        try (PrintWriter out = new PrintWriter(args[1], StandardCharsets.UTF_8)) {
            out.print(report);
        }
        println("SeedFunctions: " + report);
    }
}
