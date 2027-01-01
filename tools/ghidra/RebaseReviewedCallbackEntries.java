// Avance l'entree d'une fonction callback d'un prologue LINK vers son setup de registre.
// Args: <new-entry<TAB>old-entry TSV> <report.json>
//@category Blackfin

import ghidra.app.script.GhidraScript;
import ghidra.program.model.address.Address;
import ghidra.program.model.listing.Function;
import ghidra.program.model.listing.Instruction;
import ghidra.program.model.symbol.Reference;
import ghidra.program.model.symbol.SourceType;

import java.io.File;
import java.io.PrintWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.List;

public class RebaseReviewedCallbackEntries extends GhidraScript {
    @Override
    protected void run() throws Exception {
        String[] args = getScriptArgs();
        if (args.length != 2) throw new IllegalArgumentException("usage: entries.tsv report.json");
        List<String> reportRows = new ArrayList<>();
        int moved = 0;
        for (String line : Files.readAllLines(new File(args[0]).toPath(), StandardCharsets.UTF_8)) {
            if (line.trim().isEmpty() || line.startsWith("new_entry\t")) continue;
            String[] fields = line.split("\\t", -1);
            if (fields.length != 2) throw new IllegalArgumentException("invalid row: " + line);
            Address newEntry = toAddr(Long.parseUnsignedLong(fields[0], 16));
            Address oldEntry = toAddr(Long.parseUnsignedLong(fields[1], 16));
            Function oldFunction = getFunctionAt(oldEntry);
            Instruction setup = currentProgram.getListing().getInstructionAt(newEntry);
            if (oldFunction == null || setup == null || newEntry.compareTo(oldEntry) >= 0) {
                throw new IllegalStateException("callback prefix / function mismatch at " + newEntry);
            }
            Address cursor = newEntry;
            while (cursor.compareTo(oldEntry) < 0) {
                Instruction prefix = currentProgram.getListing().getInstructionAt(cursor);
                if (prefix == null || getFunctionContaining(cursor) != null) {
                    throw new IllegalStateException("gap or owned instruction before old entry " + cursor);
                }
                cursor = prefix.getMaxAddress().add(1);
            }
            if (!cursor.equals(oldEntry)) {
                throw new IllegalStateException("prefix instruction crosses old entry " + oldEntry);
            }
            Instruction oldFirst = currentProgram.getListing().getInstructionAt(oldEntry);
            if (oldFirst == null || !oldFirst.getMnemonicString().equalsIgnoreCase("LINK")) {
                throw new IllegalStateException("expected LINK at prior entry " + oldEntry);
            }
            for (Reference reference : currentProgram.getReferenceManager().getReferencesTo(oldEntry)) {
                if (reference.getReferenceType().isCall()) {
                    throw new IllegalStateException("direct call still targets old entry " + oldEntry);
                }
            }
            String newName = "guided_" + Long.toHexString(newEntry.getOffset());
            int tx = currentProgram.startTransaction("rebase callback entry " + newEntry);
            boolean commit = false;
            try {
                currentProgram.getFunctionManager().removeFunction(oldEntry);
                Function replacement = createFunction(newEntry, newName);
                if (replacement == null || !replacement.getEntryPoint().equals(newEntry)
                        || !replacement.getBody().contains(oldEntry)) {
                    throw new IllegalStateException("new body did not absorb old entry " + oldEntry);
                }
                moved++;
                commit = true;
                reportRows.add("{\"new_entry\":\"" + newEntry + "\",\"old_entry\":\""
                        + oldEntry + "\",\"name\":\"" + newName + "\",\"body_bytes\":"
                        + replacement.getBody().getNumAddresses() + "}");
            } finally {
                currentProgram.endTransaction(tx, commit);
            }
        }
        try (PrintWriter out = new PrintWriter(new File(args[1]), "UTF-8")) {
            out.println("{\"moved\":" + moved + ",\"entries\":[" + String.join(",", reportRows) + "]}");
        }
        println("RebaseReviewedCallbackEntries: moved=" + moved);
    }
}
