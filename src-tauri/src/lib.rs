use std::fs;
use std::path::Path;
use std::process::Command;
use serde::Serialize;

#[derive(Serialize)]
pub struct ProyectoIDE {
    nombre: String,
    ruta: String,
    existe_fisicamente: bool,
}

#[tauri::command]
fn escanear_proyectos() -> Result<Vec<ProyectoIDE>, String> {
    let mut encontrados = Vec::new();

    // Directorios principales donde los developers suelen guardar sus códigos
    let directorios_a_escanear = vec![
        std::env::var("USERPROFILE").unwrap_or_default() + "\\Desktop",
        std::env::var("USERPROFILE").unwrap_or_default() + "\\Documents",
        std::env::var("USERPROFILE").unwrap_or_default() + "\\Proyectos",
        std::env::var("USERPROFILE").unwrap_or_default() + "\\Projects",
    ];

    for dir_base in directorios_a_escanear {
        let path = Path::new(&dir_base);
        if path.exists() {
            if let Ok(entradas) = fs::read_dir(path) {
                for entrada in entradas.flatten() {
                    let p = entrada.path();
                    if p.is_dir() {
                        // Criterios universales de proyectos de desarrollo:
                        // 1. Tiene .idea (JetBrains/Android Studio)
                        // 2. Tiene .vscode (Visual Studio Code)
                        // 3. Tiene .git (Repositorios de código)
                        // 4. Tiene pom.xml o build.gradle (Java / Eclipse / Maven / Gradle)
                        let es_proyecto = p.join(".idea").exists()
                            || p.join(".vscode").exists()
                            || p.join(".git").exists()
                            || p.join("pom.xml").exists()
                            || p.join("build.gradle").exists();

                        if es_proyecto {
                            let nombre = p.file_name().unwrap_or_default().to_string_lossy().into_owned();

                            // Evitamos duplicados
                            if !encontrados.iter().any(|item: &ProyectoIDE| item.ruta == p.to_string_lossy().to_string()) {
                                encontrados.push(ProyectoIDE {
                                    nombre,
                                    ruta: p.to_string_lossy().into_owned(),
                                    existe_fisicamente: true,
                                });
                            }
                        }
                    }
                }
            }
        }
    }

    Ok(encontrados)
}

#[tauri::command]
fn borrar_proyectos(rutas: Vec<String>) -> Result<(), String> {
    for ruta in rutas {
        let path = Path::new(&ruta);
        if path.exists() && path.is_dir() {
            fs::remove_dir_all(path).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}
#[tauri::command]
fn abrir_carpeta(ruta: String) -> Result<(), String> {
    let path = Path::new(&ruta);

    let carpeta_a_abrir = if path.is_file() {
        path.parent().unwrap_or(path)
    } else {
        path
    };

    if !carpeta_a_abrir.exists() {
        return Err("La ruta física ya no existe en el disco.".to_string());
    }

    let ruta_final = carpeta_a_abrir.to_string_lossy().into_owned();

    #[cfg(target_os = "windows")]
    {
        Command::new("explorer")
            .arg(&ruta_final)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(&ruta_final)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "linux")]
    {
        Command::new("xdg-open")
            .arg(&ruta_final)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![escanear_proyectos, abrir_carpeta, borrar_proyectos])
        .run(tauri::generate_context!())
        .expect("error al iniciar la app");
}