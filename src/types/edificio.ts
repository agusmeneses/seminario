export interface Edificio {
  id: number;
  direccion: string;
  cuitEmpresa: number;
  activo?: boolean;
}

export interface FormularioNuevoEdificio {
  direccion: string;
  cuitEmpresa: string;
}
