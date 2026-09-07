export const extraerTablaDeErrorFK = (error: any): string => {
  if (error?.code === '23503' && error?.message) {
    // PostgreSQL error format: update or delete on table "Parent" violates foreign key constraint "fk_name" on table "Child"
    let match = error.message.match(/constraint "[^"]+" on table "([^"]+)"/);
    if (!match && error.details) {
      // Fallback to details: Key (...) is still referenced from table "Child".
      match = error.details.match(/from table "([^"]+)"/);
    }
    
    if (match && match[1]) {
      const tablaBD = match[1];
      const mapaNombres: Record<string, string> = {
        "Admin": "Administradores",
        "Tecnico": "Técnicos",
        "Usuario_Autorizado": "Usuarios Autorizados",
        "Especialidad": "Especialidades",
        "Equipo": "Equipos",
        "Tipo_Equipo": "Tipos de Equipo",
        "Proveedor": "Proveedores",
        "Ubicacion": "Ubicaciones",
        "Edificio": "Edificios"
      };
      return mapaNombres[tablaBD] || tablaBD;
    }
  }
  return "relacionada";
};
