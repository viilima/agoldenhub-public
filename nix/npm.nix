# The npm side of the flake (docs/nix.md): one node_modules for the whole workspace, from package-lock.json, and each
# app's page built with it.
{
  pkgs,
  root, # the repo (the flake's ./.)
}:
let
  inherit (pkgs) lib;
  nodejs = pkgs.nodejs_26;
  lock = lib.importJSON (root + "/package-lock.json");

  # the workspaces, by package name: { "@agoldenhub/types" = "packages/types"; … } (package-lock's link entries)
  workspaces = lib.mapAttrs' (
    key: entry: lib.nameValuePair (lib.removePrefix "node_modules/" key) entry.resolved
  ) (lib.filterAttrs (_: entry: entry.link or false) lock.packages);
  manifest = name: lib.importJSON (root + "/${workspaces.${name}}/package.json");

  # a workspace's own @agoldenhub dependencies, and all of them, itself included, dependencies first
  localDeps =
    name:
    let
      m = manifest name;
    in
    builtins.filter (dep: workspaces ? ${dep}) (
      builtins.attrNames ((m.dependencies or { }) // (m.devDependencies or { }))
    );
  closure =
    name:
    let
      names = map (x: x.key) (
        builtins.genericClosure {
          startSet = [ { key = name; } ];
          operator = x: map (dep: { key = dep; }) (localDeps x.key);
        }
      );
    in
    (lib.toposort (a: b: builtins.elem a (localDeps b)) names).result;

  # What npm install reads, and nothing else: a change to source code doesn't reinstall node_modules.
  npmSrc = lib.fileset.toSource {
    inherit root;
    fileset = lib.fileset.unions (
      [
        (root + "/package.json")
        (root + "/package-lock.json")
        (root + "/.npmrc")
      ]
      ++ map (dir: root + "/${dir}/package.json") (builtins.attrValues workspaces)
    );
  };

  # Every package from package-lock.json, each its own fixed-output fetch (no hash to update). importNpmLock turns the
  # workspace links (node_modules/@agoldenhub/* → packages/…) into read-only copies of the source; they are put back
  # as links, so npm links the workspaces as `npm ci` does.
  imported = pkgs.importNpmLock { npmRoot = npmSrc; };
  npmDeps =
    pkgs.runCommand "agoldenhub-npm-deps"
      {
        nativeBuildInputs = [ pkgs.jq ];
      }
      ''
        mkdir $out
        jq --slurpfile orig ${npmSrc}/package-lock.json \
          '.packages |= with_entries(if $orig[0].packages[.key].link then .value = $orig[0].packages[.key] else . end)' \
          ${imported}/package-lock.json > $out/package-lock.json
        jq --slurpfile orig ${npmSrc}/package.json \
          '.devDependencies |= with_entries(if (.key | startswith("@agoldenhub/")) then .value = $orig[0].devDependencies[.key] else . end)' \
          ${imported}/package.json > $out/package.json
      '';

  # node_modules for the whole workspace, as `npm ci` makes it. Install scripts don't run (no network in a build): the
  # lock's few that have one are drivers for the end-to-end tests and Windows' installer, which no Nix build uses.
  # A package whose install script a build does need gets its own hook here (docs/nix.md → dream2nix).
  nodeModules = pkgs.stdenv.mkDerivation {
    pname = "agoldenhub-node-modules";
    version = "0"; # nothing of its own; Nix tells builds apart by hash
    src = npmSrc;
    inherit npmDeps;
    nativeBuildInputs = [
      nodejs
      pkgs.importNpmLock.npmConfigHook
    ];
    npmRebuildFlags = [ "--ignore-scripts" ];
    dontBuild = true;
    # the workspace links point at source that isn't here (each build that uses this puts it beside them); and
    # npmConfigHook already patched the shebangs: stripping or patchelf-ing prebuilt binaries only costs time
    dontCheckForBrokenSymlinks = true;
    dontFixup = true;
    installPhase = ''
      runHook preInstall
      mkdir $out
      cp -a node_modules $out/
      runHook postInstall
    '';
  };

  # The page of an app (its svelte-app workspace): only that workspace and the workspaces it depends on are in its
  # source, so a change elsewhere doesn't rebuild it. Those dependencies build first, as turbo's ^build would.
  page =
    app:
    let
      name = "@agoldenhub/${app}-svelte-app";
      deps = closure name;
      dir = workspaces.${name};
    in
    pkgs.stdenv.mkDerivation {
      pname = lib.removePrefix "@agoldenhub/" name;
      # the app's version (its desktop shells carry it, docs: packaging.md → versions)
      version = (manifest name).version or (manifest "@agoldenhub/${app}-linux-appimage").version;
      src = lib.fileset.toSource {
        inherit root;
        fileset = lib.fileset.unions (
          [
            (root + "/package.json")
            (root + "/package-lock.json")
          ]
          ++ map (dep: root + "/${workspaces.${dep}}") deps
        );
      };
      nativeBuildInputs = [ nodejs ];
      # node_modules from the store, entry by entry; the workspace links (@agoldenhub) stay relative, so they point
      # into this source and see what builds here
      configurePhase = ''
        runHook preConfigure
        mkdir node_modules
        for entry in ${nodeModules}/node_modules/{*,.bin,.package-lock.json}; do
          [ "$(basename "$entry")" = @agoldenhub ] || ln -s "$entry" node_modules/
        done
        cp -a ${nodeModules}/node_modules/@agoldenhub node_modules/
        export HOME=$TMPDIR
        runHook postConfigure
      '';
      buildPhase = ''
        runHook preBuild
        ${lib.concatMapStringsSep "\n" (dep: "npm run build --if-present -w ${dep}") deps}
        runHook postBuild
      '';
      installPhase = ''
        runHook preInstall
        cp -r ${dir}/build $out
        runHook postInstall
      '';
    };

in
{
  inherit nodeModules;
  pages = lib.genAttrs [ "app-store" "golden-timer" "golden-noise" ] page;
}
