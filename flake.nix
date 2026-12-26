{
  description = "Ukulele Stimmgerät";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixpkgs-unstable";

  outputs =
    { nixpkgs, ... }:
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
    in
    {
      packages = forAllSystems (pkgs: {
        default = pkgs.stdenvNoCC.mkDerivation {
          pname = "ukulele-stimmen";
          inherit version;
          src = ./.;
          installPhase = ''
            install -Dm644 index.html style.css app.js -t $out
          '';
        };
      });

      devShells = forAllSystems (pkgs: {
        default = pkgs.mkShell {
          packages = [
            pkgs.gh
            pkgs.nodejs
            pkgs.python3
          ];
        };
      });
    };
}
