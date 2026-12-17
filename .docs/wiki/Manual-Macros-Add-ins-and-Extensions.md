# Manual: Macros, Add-ins and Extensions

Three ways to add your own commands to FormDeck. Each runs in a sandbox and each change it makes is one undo step. Part of the [[User-Manual]].

## Macros

View > Macros (Alt+F8) lists the macros stored in the deck, with **Run**, **Edit**, **Create** and **Delete**. The Macro Editor (Alt+F11) has the code with line numbers, Run, Stop, an output console and an API reference.

- Macros are JavaScript and are saved in the .fdec, not in .pptx. VBA in a .pptm is listed in the import warnings and never run.
- A macro runs with no network and no access to the page, stops after 10 seconds, and all its changes are one undo step.
- Macros never run when a deck opens, and the first time you run macros that came from somewhere else FormDeck asks you to confirm.

## Add-ins

Home > Add-ins, or the Add-ins tab (Get Add-ins, My Add-ins), opens the Add-ins dialog.

- **Store** lists the catalogue's add-ins with what each may do in plain words; **Add** shows the permissions again and asks before installing.
- **My Add-ins** turns each one on or off, removes it, or adds your own (**Upload my add-in** takes a .zip or a folder).
- An add-in's commands appear in the Add-ins tab and under Insert > Add-ins; a command can open a task pane at the right.
- Permissions are: read the deck, change the deck, read the selection.
- **Catalogs...** adds up to ten catalogues from other publishers; their add-ins show with a dashed border and a warning that FormDeck has not reviewed them.

Installed add-ins live in `~/formdeck/AddIns`. One whose files changed after install is turned off.

## Extensions

Form extensions are installed by FormPortal (Extensions > Manage in FormPortal), or run from a folder by form.ext while you make one.

- The **Extensions** menu lists each command as `Name: Title`, then Extensions Panel, Reload Extensions and Manage in FormPortal. The same commands are in Find a Command.
- The **Extensions panel** at the right shows each extension's name, version, source (Catalogue, File or Development), permissions and state: Ready, Needs Permission (Allow...), or Refused with the reason. Open shows its panel.
- The first time you use a version of an extension, FormDeck lists what it asks for (read and change the open document, open files you choose, save files where you choose, reach the internet): **Allow** or **Not Now**. A new version that asks for more asks again.
- On Android, a file an extension saves goes through Android's save sheet.

## Related

[[Extensions-and-Add-ins]] · [[Manual-Editing]]
