package eu.havocsmp.stash;

import com.sk89q.worldedit.EditSession;
import com.sk89q.worldedit.WorldEdit;
import com.sk89q.worldedit.bukkit.BukkitAdapter;
import com.sk89q.worldedit.extent.clipboard.Clipboard;
import com.sk89q.worldedit.extent.clipboard.BlockArrayClipboard;
import com.sk89q.worldedit.extent.clipboard.io.ClipboardFormat;
import com.sk89q.worldedit.extent.clipboard.io.ClipboardFormats;
import com.sk89q.worldedit.extent.clipboard.io.ClipboardReader;
import com.sk89q.worldedit.function.operation.ForwardExtentCopy;
import com.sk89q.worldedit.function.operation.Operations;
import com.sk89q.worldedit.math.BlockVector3;
import com.sk89q.worldedit.regions.CuboidRegion;
import com.sk89q.worldedit.session.ClipboardHolder;
import org.bukkit.Location;
import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.entity.Player;
import org.bukkit.plugin.java.JavaPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.util.Locale;

public final class HavocStashPlugin extends JavaPlugin {
    private Clipboard undoClipboard;
    private BlockVector3 undoOrigin;
    private org.bukkit.World undoWorld;

    @Override
    public void onEnable() {
        new File(getDataFolder(), "schematics").mkdirs();
        getLogger().info("HAVOC Stash enabled. Requires WorldEdit/FAWE.");
    }

    @Override
    public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
        if (!command.getName().equalsIgnoreCase("spawnstash")) return false;

        if (!(sender instanceof Player player)) {
            sender.sendMessage("§cTento příkaz může použít pouze hráč.");
            return true;
        }
        if (!player.hasPermission("havocstash.admin")) {
            player.sendMessage("§cNa tento příkaz nemáš oprávnění.");
            return true;
        }
        if (args.length == 1 && args[0].equalsIgnoreCase("undo")) {
            undo(player);
            return true;
        }
        if (args.length != 1) {
            player.sendMessage("§d§lHAVOC §8» §fPoužití: §d/spawnstash <název> §7nebo §d/spawnstash undo");
            return true;
        }

        String name = args[0].toLowerCase(Locale.ROOT);
        if (!name.matches("[a-z0-9_-]{1,32}")) {
            player.sendMessage("§cNázev může obsahovat pouze a-z, 0-9, _ a -.");
            return true;
        }

        File schematic = new File(new File(getDataFolder(), "schematics"), name + ".schem");
        if (!schematic.isFile()) {
            player.sendMessage("§cSchéma nebylo nalezeno: plugins/HAVOC-Stash/schematics/" + name + ".schem");
            return true;
        }

        try (FileInputStream in = new FileInputStream(schematic)) {
            ClipboardFormat format = ClipboardFormats.findByFile(schematic);
            if (format == null) {
                player.sendMessage("§cNeznámý formát schématu.");
                return true;
            }
            Clipboard schematicClipboard;
            try (ClipboardReader reader = format.getReader(in)) {
                schematicClipboard = reader.read();
            }

            Location target = player.getLocation();
            var world = BukkitAdapter.adapt(player.getWorld());
            BlockVector3 pasteOrigin = BlockVector3.at(
                    target.getBlockX(), target.getBlockY(), target.getBlockZ());

            // Save the exact blocks that will be overwritten, including block entities.
            BlockVector3 min = pasteOrigin.add(
                    schematicClipboard.getRegion().getMinimumPoint().subtract(schematicClipboard.getOrigin()));
            BlockVector3 max = pasteOrigin.add(
                    schematicClipboard.getRegion().getMaximumPoint().subtract(schematicClipboard.getOrigin()));
            CuboidRegion region = new CuboidRegion(world, min, max);
            BlockArrayClipboard before = new BlockArrayClipboard(region);
            try (EditSession captureSession = WorldEdit.getInstance().newEditSession(world)) {
                ForwardExtentCopy copy = new ForwardExtentCopy(
                        captureSession, region, before, region.getMinimumPoint());
                Operations.complete(copy);
            }

            try (EditSession pasteSession = WorldEdit.getInstance().newEditSession(world)) {
                Operations.complete(new ClipboardHolder(schematicClipboard)
                        .createPaste(pasteSession)
                        .to(pasteOrigin)
                        .ignoreAirBlocks(false)
                        .build());
            }

            undoClipboard = before;
            undoOrigin = min;
            undoWorld = player.getWorld();
            player.sendMessage("§d§lHAVOC §8» §aStash '" + name + "' byl vytvořen. §7Undo je připraveno.");
        } catch (Exception ex) {
            getLogger().severe("Stash paste failed: " + ex.getMessage());
            player.sendMessage("§cStash se nepodařilo vytvořit. Zkontroluj konzoli.");
        }
        return true;
    }

    private void undo(Player player) {
        if (undoClipboard == null || undoOrigin == null || undoWorld == null) {
            player.sendMessage("§cNení co vrátit.");
            return;
        }
        if (!player.hasPermission("havocstash.undo")) {
            player.sendMessage("§cNa undo nemáš oprávnění.");
            return;
        }
        try {
            var world = BukkitAdapter.adapt(undoWorld);
            try (EditSession session = WorldEdit.getInstance().newEditSession(world)) {
                Operations.complete(new ClipboardHolder(undoClipboard)
                        .createPaste(session)
                        .to(undoOrigin)
                        .ignoreAirBlocks(false)
                        .build());
            }
            undoClipboard = null;
            undoOrigin = null;
            undoWorld = null;
            player.sendMessage("§d§lHAVOC §8» §aPoslední stash byl vrácen do původního stavu.");
        } catch (Exception ex) {
            getLogger().severe("Stash undo failed: " + ex.getMessage());
            player.sendMessage("§cUndo se nepodařilo. Zkontroluj konzoli.");
        }
    }
}
