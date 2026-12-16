"""The agent programs formdeck lists beyond the shared finder's own table, added to it at run time so the finder file
stays the family's copy, unchanged and hash-checked. Loaded by app/services/agent_programs.py."""

TITLES = {"claude": "Claude Code", "codex": "Codex", "cursor": "Cursor", "antigravity": "Antigravity", "grok": "Grok Build", "opencode": "OpenCode", "ollama": "Ollama"}


def register(lookup) -> None:
    lookup.register("opencode", TITLES["opencode"], ("opencode",), install="curl -fsSL https://opencode.ai/install | bash",
                    install_windows="npm install -g opencode-ai", home=(".opencode/bin",), windows=("home:.opencode/bin",))
    lookup.register("ollama", TITLES["ollama"], ("ollama",), install="curl -fsSL https://ollama.com/install.sh | sh",
                    install_windows="irm https://ollama.com/install.ps1 | iex", windows=("local:Programs/Ollama",),
                    mac_files=("Ollama.app/Contents/Resources/ollama",))
    lookup.PROGRAMS["grok"]["title"] = TITLES["grok"]
