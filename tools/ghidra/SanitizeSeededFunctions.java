// Retire les instructions hors sections executables puis borne les fonctions semees.
// Args: <candidates.tsv> <executable-ranges.tsv> <report.json>
//@category Blackfin

import ghidra.app.script.GhidraScript;
import ghidra.program.model.address.Address;
import ghidra.program.model.address.AddressSet;
import ghidra.program.model.listing.Function;
import ghidra.program.model.listing.Instruction;
import ghidra.program.model.listing.InstructionIterator;

import java.io.File;
import java.io.PrintWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;

public class SanitizeSeededFunctions extends GhidraScript {
    private static class Range {
        long start;
        long end;
    }

    private boolean executable(Range[] ranges, long address, int length) {
        long end = address + length;
        for (Range range : ranges) {
            if (range.start <= address && end <= range.end) return true;
            if (range.start > address) return false;
        }
        return false;
    }

    @Override
    protected void run() throws Exception {
        String[] args = getScriptArgs();
        if (args.length != 3) throw new IllegalArgumentException(
            "usage: candidates.tsv executable-ranges.tsv report.json");
        ArrayList<Range> ranges = new ArrayList<>();
        for (String line : Files.readAllLines(new File(args[1]).toPath(), StandardCharsets.UTF_8)) {
            if (line.trim().isEmpty()) continue;
            String[] fields = line.split("\t");
            if (fields.length != 2) throw new IllegalArgumentException("plage invalide: " + line);
            Range range = new Range();
            range.start = Long.parseUnsignedLong(fields[0], 16);
            range.end = Long.parseUnsignedLong(fields[1], 16);
            ranges.add(range);
        }
        Range[] executableRanges = ranges.toArray(new Range[0]);

        ArrayList<Address[]> invalidInstructions = new ArrayList<>();
        InstructionIterator all = currentProgram.getListing().getInstructions(true);
        while (all.hasNext()) {
            Instruction instruction = all.next();
            long address = instruction.getAddress().getOffset();
            if (!executable(executableRanges, address, instruction.getLength())) {
                invalidInstructions.add(new Address[] {
                    instruction.getAddress(), instruction.getMaxAddress()
                });
            }
        }
        for (Address[] range : invalidInstructions) {
            currentProgram.getListing().clearCodeUnits(range[0], range[1], false);
        }

        int trimmed = 0;
        long bytesBefore = 0;
        long bytesAfter = 0;
        for (String line : Files.readAllLines(new File(args[0]).toPath(), StandardCharsets.UTF_8)) {
            if (line.trim().isEmpty()) continue;
            long value = Long.parseUnsignedLong(line.split("\t", -1)[0], 16);
            Address entry = toAddr(value);
            Function function = getFunctionAt(entry);
            if (function == null) continue;
            AddressSet body = new AddressSet(function.getBody());
            bytesBefore += body.getNumAddresses();
            AddressSet bounded = new AddressSet();
            InstructionIterator bodyInstructions = currentProgram.getListing().getInstructions(body, true);
            while (bodyInstructions.hasNext()) {
                Instruction instruction = bodyInstructions.next();
                long address = instruction.getAddress().getOffset();
                if (executable(executableRanges, address, instruction.getLength())) {
                    bounded.addRange(instruction.getMinAddress(), instruction.getMaxAddress());
                }
            }
            if (bounded.isEmpty()) throw new IllegalStateException("corps vide: " + entry);
            long before = body.getNumAddresses();
            long after = bounded.getNumAddresses();
            if (after != before) {
                function.setBody(bounded);
                trimmed++;
            }
            bytesAfter += after;
        }

        File report = new File(args[2]);
        File parent = report.getParentFile();
        if (parent != null) parent.mkdirs();
        try (PrintWriter out = new PrintWriter(report, StandardCharsets.UTF_8)) {
            out.println("{\"invalid_instructions_cleared\":" + invalidInstructions.size() +
                ",\"seeded_functions_trimmed\":" + trimmed +
                ",\"seeded_body_addresses_before\":" + bytesBefore +
                ",\"seeded_body_addresses_after\":" + bytesAfter + "}");
        }
        println("SanitizeSeededFunctions: cleared=" + invalidInstructions.size() +
            " trimmed=" + trimmed + " body=" + bytesBefore + "->" + bytesAfter);
    }
}
