export interface Edificio {
  id: number;
  nombre: string;
  direccion: string;
  cuitEmpresa: number;
  activo?: boolean;
}

export interface FormularioNuevoEdificio {
  nombre: string;
  direccion: string;
  cuitEmpresa: string;
}