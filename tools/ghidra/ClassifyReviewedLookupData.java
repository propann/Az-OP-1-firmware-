// Classifie une table executable confirmee comme donnees, jamais comme code.
// Args: <base-hex> <taille-decimale> <label> <rapport-json>
//@category Blackfin

import ghidra.app.script.GhidraScript;
import ghidra.program.model.address.Address;
import ghidra.program.model.address.AddressSet;
import ghidra.program.model.data.ArrayDataType;
import ghidra.program.model.data.ByteDataType;
import ghidra.program.model.listing.CodeUnit;
import ghidra.program.model.listing.Data;
import ghidra.program.model.listing.Function;
import ghidra.program.model.mem.MemoryBlock;
import ghidra.program.model.symbol.Reference;
import ghidra.program.model.symbol.SourceType;

import java.io.File;
import java.io.PrintWriter;
import java.util.Iterator;

public class ClassifyReviewedLookupData extends GhidraScript {
    @Override
    protected void run() throws Exception {
        String[] args = getScriptArgs();
        if (args.length != 4) {
            throw new IllegalArgumentException("usage: base-hex size label report.json");
        }
        Address start = toAddr(Long.parseUnsignedLong(args[0], 16));
        int size = Integer.parseInt(args[1]);
        Address end = start.add(size - 1L);
        MemoryBlock block = currentProgram.getMemory().getBlock(start);
        if (size <= 0 || block == null || !block.isExecute()
                || !block.equals(currentProgram.getMemory().getBlock(end))) {
            throw new IllegalStateException("plage absente ou hors d'un bloc executable");
        }
        AddressSet range = new AddressSet(start, end);
        Iterator<Function> overlaps = currentProgram.getFunctionManager().getFunctionsOverlapping(range);
        Function overlap = overlaps.hasNext() ? overlaps.next() : null;
        if (overlap != null) {
            throw new IllegalStateException("la plage recouvre la fonction " + overlap.getEntryPoint());
        }
        boolean referencedByFunction = false;
        for (Reference reference : currentProgram.getReferenceManager().getReferencesTo(start)) {
            if (getFunctionContaining(reference.getFromAddress()) != null) {
                referencedByFunction = true;
                break;
            }
        }
        if (!referencedByFunction) {
            throw new IllegalStateException("aucune reference depuis une fonction vers la base");
        }

        int removedCodeUnits = 0;
        for (CodeUnit unit = currentProgram.getListing().getCodeUnitAt(start); unit != null
                && unit.getMinAddress().compareTo(end) <= 0;
                unit = currentProgram.getListing().getCodeUnitAt(unit.getMaxAddress().add(1))) {
            removedCodeUnits++;
        }
        currentProgram.getListing().clearCodeUnits(start, end, false);
        Data data = createData(start, new ArrayDataType(ByteDataType.dataType, size, 1));
        if (data == null || data.getLength() != size) {
            throw new IllegalStateException("creation du tableau octet echouee");
        }
        currentProgram.getSymbolTable().createLabel(start, args[2], SourceType.USER_DEFINED);
        try (PrintWriter out = new PrintWriter(new File(args[3]), "UTF-8")) {
            out.println("{\"base\":\"" + start + "\",\"size\":" + size
                    + ",\"label\":\"" + args[2] + "\",\"removed_code_units\":"
                    + removedCodeUnits + ",\"created_data_length\":" + data.getLength() + "}");
        }
        println("Classified reviewed lookup data at " + start + " size=" + size
                + " removed_code_units=" + removedCodeUnits);
    }
}
