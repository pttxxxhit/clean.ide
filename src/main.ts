import { invoke } from "@tauri-apps/api/core";

interface ProyectoIDE {
  nombre: string;
  ruta: string;
  existe_fisicamente: boolean;
}

window.addEventListener("DOMContentLoaded", () => {
  const btnEscanear = document.querySelector("#btn-escanear");
  const btnSeleccionarTodo = document.querySelector("#btn-seleccionar-todo");
  const btnBorrarSeleccionados = document.querySelector("#btn-borrar-seleccionados");
  const btnCancelar = document.querySelector("#btn-cancelar");
  const listaProyectos = document.querySelector("#lista-proyectos");

  let todoSeleccionado = false;

  // 1. ESCANEAR (Arriba)
  btnEscanear?.addEventListener("click", async () => {
    if (!listaProyectos) return;
    listaProyectos.innerHTML = "<p style='padding: 10px;'>Buscando proyectos de desarrollo...</p>";

    todoSeleccionado = false;
    if (btnSeleccionarTodo) btnSeleccionarTodo.textContent = "Seleccionar Todo";

    try {
      const proyectos = await invoke<ProyectoIDE[]>("escanear_proyectos");

      if (!proyectos || proyectos.length === 0) {
        listaProyectos.innerHTML = "<p style='padding: 10px; color: #f38ba8;'>No se encontraron carpetas de proyectos.</p>";
        return;
      }

      listaProyectos.innerHTML = "";

      proyectos.forEach((proy) => {
        const div = document.createElement("div");
        div.className = "proyecto-item";
        div.style.cssText = "display: flex; align-items: center; justify-content: space-between; padding: 8px; border-bottom: 1px solid #313244;";

        div.innerHTML = `
          <div style="display: flex; align-items: center; gap: 10px; overflow: hidden; max-width: 80%;">
            <input type="checkbox" class="selector" value="${proy.ruta}">
            <strong style="white-space: nowrap;">${proy.nombre}</strong>
            <a href="#" class="ruta-link" data-ruta="${proy.ruta}" style="color: #89b4fa; font-size: 12px; text-decoration: underline; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: pointer;" title="Haz clic para abrir carpeta">
              ${proy.ruta}
            </a>
          </div>
          <button class="btn-borrar-ind" data-ruta="${proy.ruta}" style="background: #f38ba8; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; color: white;">Borrar</button>
        `;
        listaProyectos.appendChild(div);
      });

      // Abrir la carpeta usando el comando nativo de Rust al hacer clic en la ruta azul
      document.querySelectorAll(".ruta-link").forEach((link) => {
        link.addEventListener("click", async (e) => {
          e.preventDefault();
          const ruta = (e.currentTarget as HTMLElement).getAttribute("data-ruta");
          if (ruta) {
            try {
              await invoke("abrir_carpeta", { ruta });
            } catch (err) {
              alert("Error al abrir carpeta: " + err);
            }
          }
        });
      });

      // Borrado individual por fila
      document.querySelectorAll(".btn-borrar-ind").forEach((btn) => {
        btn.addEventListener("click", async (e) => {
          const ruta = (e.target as HTMLElement).getAttribute("data-ruta");
          if (ruta && confirm(`¿Eliminar definitivamente la carpeta ${ruta}?`)) {
            try {
              await invoke("borrar_proyectos", { rutas: [ruta] });
              btn.closest(".proyecto-item")?.remove();
            } catch (err) {
              alert("Error al borrar: " + err);
            }
          }
        });
      });

    } catch (e) {
      listaProyectos.innerHTML = `<p style='color: #f38ba8;'>Error: ${e}</p>`;
    }
  });

  // 2. BOTÓN 1 ABAJO: SELECCIONAR TODO / DESMARCAR TODO
  btnSeleccionarTodo?.addEventListener("click", () => {
    const checkboxes = document.querySelectorAll<HTMLInputElement>(".selector");

    if (checkboxes.length === 0) {
      return alert("Primero debes escanear para ver proyectos en la lista.");
    }

    todoSeleccionado = !todoSeleccionado;

    checkboxes.forEach((chk) => {
      chk.checked = todoSeleccionado;
    });

    if (btnSeleccionarTodo) {
      btnSeleccionarTodo.textContent = todoSeleccionado ? "Desmarcar Todo" : "Seleccionar Todo";
    }
  });

  // 3. BOTÓN 2 ABAJO: BORRAR SELECCIÓN
  btnBorrarSeleccionados?.addEventListener("click", async () => {
    const seleccionados = Array.from(document.querySelectorAll<HTMLInputElement>(".selector:checked"))
        .map(chk => chk.value);

    if (seleccionados.length === 0) return alert("Selecciona al menos un proyecto marcando la casilla.");

    if (confirm(`¿Estás seguro de eliminar ${seleccionados.length} proyecto(s) seleccionado(s)?`)) {
      try {
        await invoke("borrar_proyectos", { rutas: seleccionados });
        alert("Proyectos eliminados con éxito.");
        btnEscanear?.dispatchEvent(new Event("click"));
      } catch (err) {
        alert("Error al borrar seleccionados: " + err);
      }
    }
  });

  // 4. BOTÓN 3 ABAJO: ME ARREPENTÍ 😅 (Desmarca todas las casillas marcadas)
  btnCancelar?.addEventListener("click", () => {
    const checkboxes = document.querySelectorAll<HTMLInputElement>(".selector");
    checkboxes.forEach((chk) => (chk.checked = false));
    todoSeleccionado = false;
    if (btnSeleccionarTodo) btnSeleccionarTodo.textContent = "Seleccionar Todo";
  });
});