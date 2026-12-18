// Telefonens värmeläge enligt iOS: 0 normal, 1 varm, 2 het, 3 kritisk.
// När telefonen blir varm sänker iOS grafikkretsens fart, och då sjunker
// bildfrekvensen fast spelet gör lika mycket. Mätaren loggar det.
#[tauri::command]
fn thermal() -> i64 {
  #[cfg(target_os = "ios")]
  {
    #[allow(unused_unsafe)]
    let state = unsafe { objc2_foundation::NSProcessInfo::processInfo().thermalState() };
    state.0 as i64
  }
  #[cfg(not(target_os = "ios"))]
  {
    -1
  }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .invoke_handler(tauri::generate_handler![thermal])
    .run(tauri::generate_context!())
    .expect("Snösvängen kunde inte starta");
}
