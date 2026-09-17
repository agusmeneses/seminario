export interface TareaGenerica {
    tar_id: string;
    esp_id: string;
    esp_nombre: string;
    nombre: string;
    descripcion: string | null;
    activo: boolean;
}

export interface OR {
    or_id: string;
    plmn_id: string;
    eqp_id: string;
    eqp_nombre: string;
    descripcion: string;
    estado: number;
    prioridad: number;
    fecha_alta: string;
    fecha_fin: string | null;
    activo: boolean;
}

export interface LineaTarea {
    or_id: string;
    lintar_nro: number;
    tar_id: string;
    tar_nombre: string;
    tec_leg: string;
    tec_nombre: string;
    emp_cuit: string;
    lintar_fecha_hr_ini_estimada: string;
    lintar_fecha_hr_fin_estimada: string;
    lintar_fecha_hr_ini_real: string | null;
    lintar_fecha_hr_fin_real: string | null;
    lintar_estado: number;
    activo: boolean;
}

export interface FormularioOR {
    eqp_id: string;
    descripcion: string;
    prioridad: number;
    tareas: {
        tar_id: string;
        tec_leg: string;
        fecha_ini_estimada: string;
        fecha_fin_estimada: string;
    }[];
}

export interface FormularioLineaTarea {
    tar_id: string;
    tec_leg: string;
    fecha_ini_estimada: string;
    fecha_fin_estimada: string;
}