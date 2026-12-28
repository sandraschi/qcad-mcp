fn main() {
    // Without this an existing target/ keeps the old result and the exe still needs vcruntime140.dll (BUG-139).
    println!("cargo:rerun-if-env-changed=STATIC_VCRUNTIME");
    tauri_build::build()
}
