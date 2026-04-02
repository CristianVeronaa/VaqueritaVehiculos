/**
 * app.js - Módulo Principal y Controlador (Vanilla JS)
 * -------------------------------------------------------------------
 * Descripción: Contiene toda la lógica de negocio (CRUD) para la gestión
 * de la flotilla de vehículos. Incluye persistencia de datos local, 
 * validación mediante expresiones regulares, algoritmos de cálculo de 
 * de mantenimientos preventivos y renderizado dinámico del DOM.
 * 
 * Proyecto: Administrador de Vehículos (Tesis Académica / MVP)
 * -------------------------------------------------------------------
 */

// ==========================================
// 1. CONTROLADOR DE AUTENTICACIÓN (LOGIN)
// ==========================================
// Capturamos el formulario de inicio de sesión de index.html
const loginForm = document.getElementById('login-form');

// Si el formulario existe en la página actual, inicializamos los Event Listeners
if (loginForm) {
    // Escuchamos el evento 'submit' (Envío) del formulario
    loginForm.addEventListener('submit', function(event) {
        event.preventDefault(); // Evitamos que la página se recargue por defecto
        
        // Extraemos los valores digitados por el usuario
        const user = document.getElementById('username').value;
        const pass = document.getElementById('password').value;
        const errorMsg = document.getElementById('error-message');

        // Verificamos estrictamente con .trim() para evitar que pasen espacios en blanco.
        // Las credenciales de acceso para este MVP están predefinidas como admin y contraseña.
        if (user.trim() === "admin" && pass.trim() === "contraseña") {
            // Si son correctas, redireccionamos al usuario a la página principal del Dashboard
            window.location.href = "dashboard.html";
        } else {
            // Si fallan, removemos la clase 'hidden' para hacer visible la alerta roja
            errorMsg.classList.remove('hidden');
        }
    });

    // Event listener que oculta la alerta de error apenas el usuario comience a escribir de nuevo
    document.getElementById('username').addEventListener('input', () => {
        document.getElementById('error-message').classList.add('hidden');
    });
}

// ==========================================
// 2. DASHBOARD Y GESTIÓN DE LA FLOTILLA (CRUD)
// ==========================================
// Obtenemos el contenedor maestro donde se incrustarán las tarjetas de los vehículos
const vehiclesGrid = document.getElementById('vehicles-grid');

// Solo ejecutamos toda la lógica pesada si estamos en la página correcta (dashboard)
if (vehiclesGrid) {
    
    // --- VARIABLES Y CONSTANTES GLOBALES ---
    // URL por defecto en caso de que el usuario no asigne la foto de un vehículo.
    const DEFAULT_IMG = "https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&q=80&w=600";
    
    // Extraemos la base de datos guardada en la memoria local del navegador (LocalStorage).
    let flotillaLoc = localStorage.getItem('vehiculos_flotilla_v4');
    
    // Si existe memoria local, la convertimos de texto (JSON) a Arreglo de Objetos (Array).
    // Si no existe, creamos un arreglo de prueba por defecto para propósitos de demostración.
    let flotilla = flotillaLoc ? JSON.parse(flotillaLoc) : [
        { id: 1, modelo: "Ford Transit Utilitaria", anio: 2024, km: 12000, placa: "JSK-9021", activo: true, imagen: "https://images.unsplash.com/photo-1616422285623-13ff0162193c?auto=format&fit=crop&q=80&w=600", mtto: "", historial: [] },
        { id: 2, modelo: "Toyota Hilux Carga", anio: 2020, km: 58500, placa: "LTR-1120", activo: true, imagen: DEFAULT_IMG, mtto: "", historial: [] },
        { id: 3, modelo: "Sedán Administrativo", anio: 2018, km: 110000, placa: "MZX-3349", activo: false, imagen: "https://images.unsplash.com/photo-1550355291-bbee04a92027?auto=format&fit=crop&q=80&w=600", mtto: "Sistema Eléctrico", historial: [{fecha: "05/11/2023", motivo:"Sistema Eléctrico"}] }
    ];

    // Este arreglo espejo actúa como un buffer que contiene únicamente lo que pasará el filtro de búsqueda.
    // Inicialmente, es una copia exacta de toda la flotilla completa mediante el Spread Operator (...).
    let vehiculosAMostrar = [...flotilla]; 
    
    // Variable global vacía en la que inicializaremos el gráfico de Chart.js
    let chartInstance = null; 

    /**
     * Función Esencial: guarda o sobrescribe el arreglo principal 'flotilla' 
     * en la memoria local del usuario convirtiéndolo a cadena JSON permanente.
     */
    function guardarEnMemoria() {
        localStorage.setItem('vehiculos_flotilla_v4', JSON.stringify(flotilla));
    }

    // ==========================================
    // SISTEMA DARK/LIGHT THEME TOGGLE
    // ==========================================
    // Captura el botón del menú de navegación (símbolo de luna o sol)
    const themeToggleBtn = document.getElementById('theme-toggle');
    if (themeToggleBtn) {
        // Lee las preferencias de visualización, defecto es luminoso ('light').
        const currentTheme = localStorage.getItem('theme_v4') || 'light';
        document.documentElement.setAttribute('data-theme', currentTheme);
        themeToggleBtn.innerHTML = currentTheme === 'dark' ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
        
        // Listener del botón para intercalar entre modos de visualización
        themeToggleBtn.addEventListener('click', () => {
            const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
            const switchThemeTo = isDark ? 'light' : 'dark';
            
            // Asignar el nuevo atributo al HTML raíz para que el CSS sobrescriba los colores
            document.documentElement.setAttribute('data-theme', switchThemeTo);
            localStorage.setItem('theme_v4', switchThemeTo); // Recordar preferencia
            
            // Reemplazar icono del boton
            themeToggleBtn.innerHTML = switchThemeTo === 'dark' ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
            
            // Repintar el Chart para adaptarlo a la paleta nocturna/diurna
            updateChart(); 
        });
    }

    // ==========================================
    // ALGORITMOS DE CÁLCULO ESTADÍSTICO
    // ==========================================
    /**
     * Calcula instantáneamente los datos matemáticos mostrados en la parte superior.
     * Esta función se ejecuta siempre que ocurra un alta, baja o edición vehicular.
     */
    function upadteDashboardStats() {
        // Vinculaciones al DOM para inyectar conteos
        const statTotal = document.getElementById('stat-total');
        const statActivos = document.getElementById('stat-active');
        const statTaller = document.getElementById('stat-taller');
        const statPreventivo = document.getElementById('stat-preventivo');
        
        // Uso de .filter() para obtener tamaños (length) de sub-grupos
        const total = flotilla.length;
        const activos = flotilla.filter(c => c.activo).length;
        const taller = flotilla.filter(c => !c.activo).length;
        
        // Lógica Matemática Preventiva: Encuentra autos activos cuyo Kilometraje (Módulo de división de 10k)
        // deje un residuo mayor a 9000 ó llegue a ceros (lo que significa un múltiplo neto de diez mil).
        const requierenPreventivo = flotilla.filter(c => c.activo && (c.km % 10000 > 9000 || c.km % 10000 === 0)).length;

        // Actualizamos las visuales numéricas
        if(statTotal) statTotal.innerText = total;
        if(statActivos) statActivos.innerText = activos;
        if(statTaller) statTaller.innerText = taller;
        if(statPreventivo) statPreventivo.innerText = requierenPreventivo;

        // Llamada a renderizar la gráfica proveyendo el suministro de Activos vs Taller.
        updateChart(activos, taller);
    }

    /**
     * Inicializa y destruye (si es necesario) el lienzo (Canvas) de Chart.js 
     * pintando una gráfica tipo "Doughnut" iteractiva de la salud de la Red Vehicular.
     */
    function updateChart(a, t) {
        const ctx = document.getElementById('flotaChart');
        if (!ctx) return;

        // Adaptamos el color de letra para la leyenda dependiendo del Modo seleccionado
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        const txtColor = isDark ? '#ECF0F1' : '#2C3E50';

        // Prevenimos el error clásico de instancias duplicadas del Canvas en JavaScript ("Chart overlaps")
        if (chartInstance) { chartInstance.destroy(); }

        // Creamos la nueva instancia gráfica y le proveemos la configuración semántica.
        chartInstance = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['Vigentes Operando', 'En Mantenimiento'],
                datasets: [{
                    data: [a || 0, t || 0],
                    backgroundColor: ['#2ECC71', '#E74C3C'],
                    borderWidth: 2,
                    borderColor: isDark ? '#1E1E1E' : '#FFFFFF',
                    hoverOffset: 10
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'right', labels: { color: txtColor, font: {family: 'Inter'} } }
                }
            }
        });
    }

    // ==========================================
    // SISTEMAS DE INTERFAZ (UI) : TOASTS Y MODALS
    // ==========================================
    
    /**
     * Creador Dinámico de Notificaciones UI (Toasts).
     * Levanta elementos visuales desde la esquina validando si son de tipo Examen 
     * Exitoso (success), Riesgoso (danger) o Alerta (warning).
     */
    window.showToast = function(mensaje, tipo = "success") {
        const container = document.getElementById('toast-container');
        if(!container) return; 

        const toast = document.createElement('div');
        toast.className = `toast toast-${tipo}`; // Permutará estilos según clase CSS
        
        let iconHtml = '<i class="fa-solid fa-circle-check"></i>';
        if (tipo === 'danger') iconHtml = '<i class="fa-solid fa-circle-exclamation"></i>';
        if (tipo === 'warning') iconHtml = '<i class="fa-solid fa-bell"></i>';
        
        toast.innerHTML = `${iconHtml} <div class="toast-content"><p>${mensaje}</p></div>`;
        container.appendChild(toast); 

        // Generamos un borrado diferido tras (4400ms) para que la notificación se autodestruya 
        // evitando fugas de memoria y desborde visual en la ventana del navegador
        setTimeout(() => { if(container.contains(toast)) container.removeChild(toast); }, 4400);
    }

    /**
     * Utilidad global: Oculta (asigna la clase .hidden) a todas las ventanas
     * modales superpuestas existentes reduciendo código redundante.
     */
    window.closeModals = function() {
        document.getElementById('vehicle-modal').classList.add('hidden');
        document.getElementById('maintenance-modal').classList.add('hidden');
        document.getElementById('history-modal').classList.add('hidden');
    };

    /**
     * Motor de Búsqueda de Texto en Vivo. Se dispara al teclear gracias a (onkeyup).
     */
    window.filterData = function() {
        const query = document.getElementById('search-input').value.toLowerCase();
        
        // Asignamos a la variable visual solo aquellos cuyo Modelo, Placa o Tipo de Mtto coincida.
        vehiculosAMostrar = flotilla.filter(carro => 
            carro.modelo.toLowerCase().includes(query) || 
            carro.placa.toLowerCase().includes(query) ||
            carro.mtto.toLowerCase().includes(query)
        );
        // Desencadena el renderizado que redibujará el DOM con las limitantes del arreglo nuevo.
        renderVehicles();
    };

    // ==========================================
    // MOTOR DE RENDERIZADO VISUAL (VEHICLE GRID)
    // ==========================================
    /**
     * Base Angular del DOM: Crea las Tarjetas HTML inyectándolas desde las memorias 
     * en crudo, analizando lógicas de estado por cada iteración del mapa `.forEach()`
     */
    function renderVehicles() {
        upadteDashboardStats(); // Exige actualización a la cabecera estadística.
        vehiclesGrid.innerHTML = ''; // Limpiar lienzo de vehículos en cada render forzado
        
        if (vehiculosAMostrar.length === 0) {
            vehiclesGrid.innerHTML = `<p style="color:var(--text-muted); grid-column:1/-1; text-align:center; padding: 50px;">Ningún resultado devuelto por la búsqueda o inventario vacío.</p>`;
            return;
        }

        // Bucle vital Iterador de Componentes
        vehiculosAMostrar.forEach((carro) => {
            const col = document.createElement('div');
            col.className = 'white-card vehicle-card'; // Inyectar clases base CSS
            
            // Trato a datos corruptos o valores ausentes (Fallback Values)
            const urlImagen = (carro.imagen && carro.imagen.trim() !== "") ? carro.imagen : DEFAULT_IMG;
            const anioText = carro.anio ? carro.anio : 'N/D';
            const kmRaw = carro.km ? parseInt(carro.km) : 0;
            // Añade formato comas a millas/kilometrajes grandes (ej: 1,000,000) vía Regex
            const kmText = kmRaw.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",") + ' km'; 

            // FLAG: Semáforo Predictivo - Comprueba múltiplos de Diez Mil exactos o umbrales de advertencia.
            const alarmaNaranja = carro.activo === true && (kmRaw > 0 && (kmRaw % 10000 > 9000 || kmRaw % 10000 === 0));

            // Clases predefinidas si Activo / Taller
            let badgeClass = carro.activo ? 'status-active' : 'status-maintenance';
            let statusText = carro.activo ? 'En Operación' : `Taller: ${carro.mtto}`;

            // Sobrescrituras y prioridades: La alerta naranja preventiva pisa el estatus verde natural.
            if(alarmaNaranja) {
                badgeClass = 'status-warning';
                statusText = 'Requiere Preventivo';
            }

            // Elección del botón de Call-to-Action primario según su actividad laboral.
            let botonPrimario = "";
            if(carro.activo) {
                botonPrimario = `<button class="btn-card btn-wide btn-soft-danger" onclick="openMaintenanceModal(${carro.id})"><i class="fa-solid fa-wrench"></i> Generar Orden Mantenimiento</button>`;
            } else {
                botonPrimario = `<button class="btn-card btn-wide btn-success-solid" onclick="toggleStatus(${carro.id})"><i class="fa-solid fa-power-off"></i> Reactivar Coche</button>`;
            }
            
            // Componentización mediante cadenas literales (Template strings `` HTML)
            col.innerHTML = `
                <div class="vehicle-img-container">
                    <span class="year-badge-img">${anioText}</span>
                    <img src="${urlImagen}" alt="Foto de ${carro.modelo}">
                </div>
                <div class="vehicle-info">
                    <h3>${carro.modelo}</h3>
                    <p><i class="fa-solid fa-id-card"></i> <strong>Placas:</strong> ${carro.placa}</p>
                    <p><i class="fa-solid fa-gauge-high"></i> <strong>Odómetro:</strong> ${kmText}</p>
                    <span class="status-badge ${badgeClass}"><i class="fa-solid fa-circle"></i> ${statusText}</span>
                </div>
                <div class="vehicle-actions">
                    <div class="actions-row">
                        <button class="btn-card btn-edit" title="Editar Info Central" onclick="openVehicleModal(${carro.id})"><i class="fa-solid fa-pen"></i> Editar</button>
                        <button class="btn-card btn-history" title="Ver Bitácora de Visitas" onclick="openHistoryModal(${carro.id})"><i class="fa-solid fa-clipboard-list"></i> Historial</button>
                        <button class="btn-card btn-delete" title="Destruir y Rematar este vehículo" onclick="deleteVehicle(${carro.id})"><i class="fa-solid fa-trash"></i></button>
                    </div>
                    ${botonPrimario}
                </div>
            `;
            
            // Empujar al DocumentObject (DOM) del Navegador actual
            vehiclesGrid.appendChild(col);
        });
    }

    // ==========================================
    // CREADOR / MODIFICADOR (FORMULARIOS & REGEX)
    // ==========================================
    
    /**
     * Módulo que decide si el Formulario servirá para Editar un Automotor Previo (Pasas un ID por argumento)
     * o si será para CREAR de la nada un nuevo registro limpio (ID nulo o omitido).
     */
    window.openVehicleModal = function(id = null) {
        const titulo = document.getElementById('modal-title');
        
        // Nodos del input de Formulario (Caché por referencia)
        const inputId = document.getElementById('veh-id');
        const inputModelo = document.getElementById('veh-model');
        const inputPlaca = document.getElementById('veh-plate');
        const inputImagen = document.getElementById('veh-image');
        const inputAnio = document.getElementById('veh-year');
        const inputKm = document.getElementById('veh-km');

        // Escenario: EDICIÓN EXISTENTE
        if(id) {
            titulo.innerHTML = `<i class="fa-solid fa-pen-to-square"></i> Modificar Unidad`;
            // Caza al vehículo en el Array original
            const currentCar = flotilla.find(c => c.id === id); 
            
            // Asigna retrospectivamente sus propiedades al formulario actual para pre-relleno visual.
            inputId.value = currentCar.id;
            inputModelo.value = currentCar.modelo;
            inputPlaca.value = currentCar.placa;
            inputImagen.value = currentCar.imagen === DEFAULT_IMG ? "" : currentCar.imagen;
            inputAnio.value = currentCar.anio || "";
            inputKm.value = currentCar.km || "";
        } 
        // Escenario: CONSTRUCCIÓN RECIENTE
        else {
            titulo.innerHTML = `<i class="fa-solid fa-truck-medical"></i> Registrar Nuevo Vehículo`;
            // Vaciamos a Nulls por seguridad, si no se filtran datos previos no gratos
            inputId.value = ""; inputModelo.value = ""; inputPlaca.value = ""; inputImagen.value = "";
            inputAnio.value = ""; inputKm.value = "";
        }
        
        // Renderizamos (levantamos a la pantalla superior) la ventana Modal 
        document.getElementById('vehicle-modal').classList.remove('hidden');
    };

    /**
     * Subida al Servidor Virtual (Submit Form Event). 
     * Incorpora validación de Expresión Regular exigente para salvaguardar las placas base.
     */
    document.getElementById('vehicle-form').addEventListener('submit', function(e) {
        e.preventDefault(); // Prevenir el viaje http o refresco default del navegador

        const formId = document.getElementById('veh-id').value;
        const formModel = document.getElementById('veh-model').value;
        const formPlate = document.getElementById('veh-plate').value.toUpperCase(); // Prevé minusculas a la fuerza
        const formImage = document.getElementById('veh-image').value;
        const formAnio = document.getElementById('veh-year').value;
        const formKm = document.getElementById('veh-km').value;

        // V4: GESTOR DE IDENTIDADES (RegEx validation).
        // Busca al inicio (^), espera de la A-Z o guarimos 0-9 con guión medio opcional en una extensión de 6 a 8 tokens, para el final ($).
        const regexPlacas = /^[A-Z0-9-]{6,8}$/;
        // Procede a testear estrictamente
        if(!regexPlacas.test(formPlate)) {
            showToast("La placa debe contener 6 a 8 letras o números y usar un formato legal (Ej. ABC-1234)", "danger");
            return; // Exit point. Retiene el Submit y protege la persistencia (Cancela inserción).
        }

        // Si existe un formulario ID, indica que solo es un POST/Update (EDICIÓN)
        if (formId) {
            const index = flotilla.findIndex(c => c.id == formId);
            if(index !== -1) {
                // Reescribe el núcleo del Objeto del Array
                flotilla[index].modelo = formModel;
                flotilla[index].placa = formPlate;
                flotilla[index].imagen = formImage;
                flotilla[index].anio = formAnio;
                flotilla[index].km = formKm;
            }
            showToast("Expediente reescrito libre de errores.", "success");
        } 
        // Sí NO existe FormID, entonces es una Generación Limpia (NUEVO REGISTRO)
        else {
            // Algoritmo Auto-Incremental : En base a la ID más grande sumatoria le añade 1 garantizando Identificador único.
            let newId = flotilla.length > 0 ? Math.max(...flotilla.map(c => c.id)) + 1 : 1;
            
            // Empuja (.push) el Diccionario Completo a la flotilla global en formato objeto JSON
            flotilla.push({
                id: newId, modelo: formModel, placa: formPlate, imagen: formImage,
                anio: formAnio, km: formKm, activo: true, mtto: "", historial: []
            });
            showToast(`Vehículo ${formPlate} matriculado en Memoria V4.`, "success");
        }

        guardarEnMemoria(); // Aplica un 'Commit' al caché JS
        filterData();       // Recalcula Render por si está activa la barra de búsqueda 
        closeModals();      // Tira y mata la venta visual
    });

    // ==========================================
    // ORDENES DE CORRECCIÓN CLÍNICA (MANTENIMIENTO) E HISTORIALES
    // ==========================================
    
    /**
     * Intermediador visual. Asigna el ID del coche que está enviándose a taller,
     * y extrae en pantalla del usuario el Modal con menú despelgable HTML <select>.
     */
    window.openMaintenanceModal = function(id) {
        document.getElementById('maint-car-id').value = id;
        document.getElementById('maintenance-modal').classList.remove('hidden');
    };

    /**
     * Motor de Suspensión Operativa. Recibe el botón de Enviar Mantenimiento definitivo,
     * da de baja el vehículo, lo pinta de Rojo y guarda un sello de auditoría con "Fecha Hoy".
     */
    window.confirmMaintenance = function() {
        const idCarro = parseInt(document.getElementById('maint-car-id').value);
        const tipoSeleccionado = document.getElementById('maint-type').value; // Extrae el <option> marcado.

        const index = flotilla.findIndex(v => v.id === idCarro);
        if (index !== -1) {
            flotilla[index].activo = false;       // Bandera Lógica: Apagado (Renderizar en rojo/taller y quitar donas).
            flotilla[index].mtto = tipoSeleccionado;
            
            // API Temporal JS de Fechas : Creación de estampa "short" Ej. "14 oct, 2024".
            const fechaHoy = new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
            
            // Safeguard (Salvaguarda de Arreglo nulo). En caso de migrar objetos viejos al v4 que no tengan llave "historial".
            if(!flotilla[index].historial) flotilla[index].historial = [];
            
            // Anexamos (.push) al Arreglo Médico Histórico del Objeto la nueva cita mecánica.
            flotilla[index].historial.push({
                fecha: fechaHoy,
                motivo: tipoSeleccionado
            });
            
            // Repetimos rutinas maestras
            guardarEnMemoria(); 
            showToast(`Se expidió bitácora para reparación por ${tipoSeleccionado}`, "warning"); 
            closeModals();
            filterData();
        }
    };

    /**
     * Motor de Reactivación. Revierte lógicas booleanas negativas de mantenimiento,
     * volviendo el coche Funcional para ruta y limipiando la etiqueta roja temporal
     * (sin purgarle su bitácora clínica resguardada).
     */
    window.toggleStatus = function(id) {
        const index = flotilla.findIndex(v => v.id == id);
        if (index !== -1) {
            flotilla[index].activo = true; 
            flotilla[index].mtto = ""; 
            
            guardarEnMemoria(); 
            showToast("Mecánicos dieron el alta a la unidad; Regresa a laborar.", "success"); 
            filterData();
        }
    };

    /**
     * Purga y Destrucción Absoluta. Suprime permanentemente al modelo y su vida de los arreglos.
     * Utiliza interfaz nativa Confirm de Javascript invocada como escudo anti-accidentes fatalidades.
     */
    window.deleteVehicle = function(id) {
        if (confirm("Alerta del Sistema V4: \n¿Estás seguro que deseas erradicar la matrícula completa de Memoria Central? \n(Esta acción es completamente irreversible).")) {
            // El filter destructivo sobreescribe "flotilla" removiendo el ID deseado internamente
            flotilla = flotilla.filter(v => v.id !== id);
            
            guardarEnMemoria(); // Aplasta la llave local antigua confirmando el asesinato virtual
            showToast("Base de datos purgada. Vehículo destruido.", "danger"); 
            filterData(); 
        }
    };

    // ==========================================
    // RUTINAS DE BITÁCORA VIRTUAL EN DOM (TABLAS HTML)
    // ==========================================
    
    /**
     * Analista Interceptivo. Lee el arreglo guardado internalizado individual de ese carro
     * ".historial = []" - y lo traduce, de ser que haya incidencias contadas, 
     * inyectando sub-Etiquetas <tr><td> (Filas y celdas HTML) para estructurarlas.
     */
    window.openHistoryModal = function(id) {
        const car = flotilla.find(c => c.id === id);
        if(!car) return;

        // Renderizar Encabezado nominal personalizado
        document.getElementById('history-car-name').innerText = `${car.modelo} [Placa: ${car.placa}]`;
        const tBody = document.getElementById('history-table-body');
        
        // Aplastamiento visual (limpieza) previo a impresión final
        tBody.innerHTML = '';
        
        const mHistorial = car.historial || [];

        if (mHistorial.length === 0) {
            // Default visual en caso de arr == 0 incidiencias
            tBody.innerHTML = `<tr><td colspan="2" style="text-align:center; color: var(--text-muted);">Sin historial de mantenimiento o incidencias. Vehículo virgen.</td></tr>`;
        } else {
            // Modificamos a Reversa para que en la tabla superior se vea el último arreglo entrante y el más viejo baje.
            const arrReverso = [...mHistorial].reverse();
            arrReverso.forEach(registro => {
                const tr = document.createElement('tr');
                tr.innerHTML = `<td><b>${registro.fecha}</b></td> <td>${registro.motivo}</td>`;
                tBody.appendChild(tr); // Inyecciones progresivas al cuerpo de tabla TBody
            });
        }
        
        document.getElementById('history-modal').classList.remove('hidden');
    }

    // ==========================================
    // EXPORTACIÓN A EXCEL: ALGORITMOS DE TRANSICIÓN CSV (.CSV Blobbing)
    // ==========================================
    /**
     * Empaqueta el objeto de JavaScript Crudo en líneas de coma ( , ) separadas por 
     * \n (Enter o Nueva Linea) compatibles con el estándar de cifrado mundial Excel CSV.
     */
    window.exportToCSV = function() {
        if(flotilla.length === 0) { showToast("Plataforma vacía. No exportable.", "warning"); return; }
        
        // Primera fila: Cabezales de lectura Excel. (Column Name Definitions)
        const header = ["ID,Modelo,Año,Placas,Kilometraje,Condicion Actual,ULTIMO MOTIVO_TALLER,CANTIDAD_VISITAS_TALLER_HISTORICA"];
        
        // Loop Map Extracción del Array global 
        const rowData = flotilla.map(v => {
            const estado = v.activo ? "VIGENTE" : "TALLER";
            const hLen = v.historial ? v.historial.length : 0;
            // Se encapsulan con comilla doble inglesa (" ") variables string (como modelos o placa)
            // previniendo que una coma digitada por el humano, quiebre artificialmente la fila excel limitante.
            return `${v.id},"${v.modelo}",${v.anio || 0},"${v.placa}",${v.km || 0},"${estado}","${v.mtto || 'A SALVO'}",${hLen}`;
        });
        
        // Concatena y une Arrays usando el enter de OS
        const csvContent = header.concat(rowData).join("\n"); 
        
        // Protocolo BLOB Genérico local: Fabricar el objeto inyectandole el protocolo Universal Unicode (UTF-8 BOM),
        // Que obliga a la computadora a admitir Acentos Latinos, Eñes (ñ) y símbolos raros sin quebro visual en Excel.
        const blob = new Blob(["\uFEFF"+csvContent], { type: 'text/csv;charset=utf-8;' }); 
        const url = URL.createObjectURL(blob);
        
        // Trick de Descarga de Archivos Virtuales: Creas un link etiqueta 'a' fantasma, pones descarga, le das Auto-Clic programático. 
        const a = document.createElement("a");
        a.href = url; a.download = `Flotilla_PRO_CSV_Download.csv`; document.body.appendChild(a); a.click();
        
        // Matas URL Revocando el Objeto liberando VRAM al browser del cliente.
        setTimeout(function() { document.body.removeChild(a); window.URL.revokeObjectURL(url); }, 0); 
        
        showToast("Extracción Inteligente completada (Excel).", "success");
    }

    // ==========================================
    // IMPORTACIÓN MASIVA: PARSER O DESCOMPRESOR CSV
    // ==========================================
    /**
     * Listener Oculto (Maneja la acción de cuando la persona Escoge su arhivo .CSV de la PC mediante la Interfaz).
     * Usa la propiedad Web API nativa conocida como 'FileReader()'
     */
    document.getElementById('csv-file-input').addEventListener('change', function(e) {
        const file = e.target.files[0];
        if(!file) return;

        showToast("Leyendo documento XLS/CSV cifrado...", "warning");

        const reader = new FileReader(); // Iniciar Instancia de Lector OS 
        
        // Qué ocurre tras que el PC del usuario destripa y carga los binarios del Archivo? (Onload Event)
        reader.onload = function(event) {
            const raw = event.target.result;
            // Destripa saltos de lineas universales: Funciona con los enters de Windows (\r\n) y de MAC/Linux (\n).
            const rows = raw.split(/\r?\n/); 
            
            let insertedCount = 0;
            
            // Loop For de Insercion iterativa: EMPIEZO EN [ 1 ] saltándome intencionalment el 0 , el cual es el cabezal título.
            for(let i=1; i < rows.length; i++) {
                const rowLine = rows[i].trim();
                // Salvaguardas OS: Ignorar celdas fantasmas o lineas enteras excel en blanco invisibles si se dejan accidentalmente .
                if(rowLine.length === 0) continue; 
                
                // Cortador y Deflector de datos (Quiebre por comas del formato CSV).
                const cols = rowLine.split(',');
                
                // Extracción cruda: Si la posición 1 (Modelo) tiene valor, retíralle las comillas extrañas remanecidas gracias a Regex global (/g) e infliltra el Dato Real.
                const parsedModel = cols[1] ? cols[1].replace(/['"]+/g, '') : "Carro Genérico CSV";
                const parsedYear = cols[2] ? parseInt(cols[2]) : 2010;
                const parsedPlate = cols[3] ? cols[3].replace(/['"]+/g, '').toUpperCase() : "IMP-404";
                const parsedKm = cols[4] ? parseInt(cols[4]) : 0;
                
                // Auto ID (Re-cálculo algoritmico en masa por cada iterador empujando ID +1).
                let newId = flotilla.length > 0 ? Math.max(...flotilla.map(c => c.id)) + 1 : 1;
                
                // Embutir Data Objeto Inmigrante a Array Local
                flotilla.push({
                    id: newId, modelo: parsedModel, placa: parsedPlate, imagen: DEFAULT_IMG,
                    anio: parsedYear, km: parsedKm, activo: true, mtto: "", historial: []
                });
                insertedCount++; // Adicionar recuento matemático post mortem para enseñárselo al directivo.
            }

            // Commit final a Bases
            guardarEnMemoria();
            filterData(); // Imprime forzoso a pantalle el resultado para que el usuario evite tener que apachar F5.
            
            showToast(`Importación Masiva exitosa: ${insertedCount} vehículos agregados combinados a la red.`, "success");
            // Limpia cache Input file permitiéndote darle Subir múltiples veces el Mismo Archivo de quererlo tú así.
            document.getElementById('csv-file-input').value = "";
        };

        // Dar el Orden directo de Disparas, leer en modo Lectura de Texto y desencadenar arriba
        reader.readAsText(file); 
    });

    // ==========================================
    // INICIADOR / ARRANQUE PRIMIGENIO DE EJECUCIÓN 
    // ==========================================
    
    // Asocia ruta de deslogueo.
    const logoutBtn = document.getElementById('logout-btn');
    if(logoutBtn) logoutBtn.addEventListener('click', () => { window.location.href = "index.html"; });

    // Llamada primigenia y fundamental. Hace que todo el tablero despierte y pinte 
    // todos los componentes HTML la precisa primera vez que entra la pantalla cargando su UI.
    renderVehicles();
}
