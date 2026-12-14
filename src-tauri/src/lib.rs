//! Aurum para Windows: janela do app + ícone perto do relógio (bandeja).
//! Fechar a janela só esconde o app, para ele continuar avisando dos prazos.
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager, WindowEvent,
};

/// v1.5.0: o Aurum lembra o tamanho e a posição da janela (e se estava maximizada).
/// A visibilidade fica de fora, para "abrir junto com o Windows" continuar começando escondido.
#[cfg(desktop)]
fn estado_janela() -> tauri_plugin_window_state::StateFlags {
    use tauri_plugin_window_state::StateFlags;
    StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED
}
#[cfg(desktop)]
fn guarda_janela(app: &tauri::AppHandle) {
    use tauri_plugin_window_state::AppHandleExt;
    let _ = app.save_window_state(estado_janela());
}

fn mostrar(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default();

    #[cfg(desktop)]
    {
        // abrir o Aurum de novo só traz a janela que já está aberta
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| mostrar(app)));
        builder = builder
            .plugin(tauri_plugin_autostart::init(
                tauri_plugin_autostart::MacosLauncher::LaunchAgent,
                Some(vec!["--oculto"]),
            ))
            .plugin(tauri_plugin_updater::Builder::new().build())
            .plugin(tauri_plugin_window_state::Builder::default().with_state_flags(estado_janela()).build());
        // v1.6.0: a janela não tem mais a barra padrão do Windows; os botões ficam na barra do app.
        // Este complemento devolve o menu de layouts do Windows 11 ao botão maximizar (id "janMax").
        builder = builder.plugin(tauri_plugin_snap_layout::init().button_id("janMax").build());
    }

    builder
        .plugin(tauri_plugin_oauth::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            // ícone da bandeja com menu
            let abrir = MenuItem::with_id(app, "abrir", "Abrir o Aurum", true, None::<&str>)?;
            let sair = MenuItem::with_id(app, "sair", "Sair do Aurum", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&abrir, &sair])?;
            TrayIconBuilder::with_id("aurum")
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("Aurum")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, ev| match ev.id.as_ref() {
                    "abrir" => mostrar(app),
                    "sair" => {
                        #[cfg(desktop)]
                        guarda_janela(app);
                        app.exit(0)
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, ev| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = ev {
                        mostrar(tray.app_handle());
                    }
                })
                .build(app)?;

            // aberto junto com o Windows: começa escondido na bandeja
            if std::env::args().any(|a| a == "--oculto") {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.hide();
                }
            }
            Ok(())
        })
        .on_window_event(|janela, ev| {
            if let WindowEvent::CloseRequested { api, .. } = ev {
                // fechar = esconder (o Aurum continua perto do relógio para avisar dos prazos)
                api.prevent_close();
                #[cfg(desktop)]
                guarda_janela(janela.app_handle());
                let _ = janela.hide();
            }
        })
        .run(tauri::generate_context!())
        .expect("erro ao iniciar o Aurum");
}
