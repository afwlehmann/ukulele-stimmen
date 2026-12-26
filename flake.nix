{
  description = "Ukulele Stimmgerät";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixpkgs-unstable";
    git-hooks = {
      url = "github:cachix/git-hooks.nix";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  outputs =
    { nixpkgs, git-hooks, ... }:
    let
      systems = [
        "aarch64-darwin"
        "x86_64-darwin"
        "aarch64-linux"
        "x86_64-linux"
      ];
      forAllSystems = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});

      packageJson = ./package.json;
      # Version aus package.json, falls vorhanden; sonst Fallback.
      version =
        if builtins.pathExists packageJson then
          (builtins.fromJSON (builtins.readFile packageJson)).version
        else
          "0.0.0";

      siteFor =
        pkgs:
        pkgs.stdenvNoCC.mkDerivation {
          pname = "ukulele-stimmen";
          inherit version;
          src = ./.;
          installPhase = ''
            install -Dm644 index.html style.css app.js -t $out
          '';
        };

      # Lint-, Format- und Commit-Prüfungen (Git Hooks und CI-Check)
      hooksFor =
        pkgs:
        git-hooks.lib.${pkgs.stdenv.hostPlatform.system}.run {
          src = ./.;
          hooks = {
            biome = {
              enable = true;
              # HTML wird von Biome nicht geprüft
              files = "\\.(js|css|json)$";
            };
            nixfmt.enable = true;
            deadnix.enable = true;
            statix.enable = true;
            check-json.enable = true;
            end-of-file-fixer.enable = true;
            trim-trailing-whitespace.enable = true;
            convco.enable = true; # Conventional Commits (commit-msg)
          };
        };
    in
    {
      packages = forAllSystems (pkgs: {
        default = siteFor pkgs;
      });

      checks = forAllSystems (pkgs: {
        pre-commit = hooksFor pkgs;
        build = siteFor pkgs;
      });

      devShells = forAllSystems (pkgs: {
        default =
          let
            hooks = hooksFor pkgs;
          in
          pkgs.mkShell {
            packages = [
              pkgs.gh
              pkgs.nodejs
              pkgs.python3
              pkgs.convco
            ]
            ++ hooks.enabledPackages;
            # installiert die Git Hooks (pre-commit und commit-msg)
            inherit (hooks) shellHook;
          };
      });
    };
}
