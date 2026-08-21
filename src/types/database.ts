export interface Empresa {
  id?: string | number;
  EMP_CUIT?: string | number;
  EMP_nombre?: string;
  EMP_telefono?: string | number;
  EMP_correo?: string;
  nombre?: string;
  razon_social?: string;
  name?: string;
  cuit?: string;
  rut?: string;
  rfc?: string;
  cif?: string;
  tax_id?: string;
  direccion?: string;
  address?: string;
  telefono?: string;
  phone?: string;
  email?: string;
  contacto?: string;
  activo?: boolean;
  estado?: string;
  created_at?: string;
  updated_at?: string;
  [key: string]: any;
}

export type FetchState = 'idle' | 'loading' | 'success' | 'error';
