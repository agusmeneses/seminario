const fs = require('fs');
const path = require('path');

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(function(file) {
    file = path.join(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) { 
      results = results.concat(walk(file));
    } else { 
      if (file.endsWith('.tsx')) results.push(file);
    }
  });
  return results;
}

const files = walk('./src/views');
files.push('./src/components/Tabla.tsx');
files.push('./src/components/ModalConfirmacion.tsx');

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  let original = content;
  
  content = content.replace(/Eliminar usuario/g, 'Inhabilitar usuario');
  content = content.replace(/eliminar al usuario/g, 'inhabilitar al usuario');
  content = content.replace(/textoConfirmar="Eliminar"/g, 'textoConfirmar="Inhabilitar"');
  content = content.replace(/Eliminar ubicación/g, 'Inhabilitar ubicación');
  content = content.replace(/eliminar la ubicación/g, 'inhabilitar la ubicación');
  content = content.replace(/Eliminar tipo de equipo/g, 'Inhabilitar tipo de equipo');
  content = content.replace(/eliminar el tipo de equipo/g, 'inhabilitar el tipo de equipo');
  content = content.replace(/Eliminar especialidad/g, 'Inhabilitar especialidad');
  content = content.replace(/eliminar la especialidad/g, 'inhabilitar la especialidad');
  content = content.replace(/Eliminar edificio/g, 'Inhabilitar edificio');
  content = content.replace(/eliminar el edificio/g, 'inhabilitar el edificio');
  content = content.replace(/Eliminar equipo/g, 'Inhabilitar equipo');
  content = content.replace(/eliminar el equipo/g, 'inhabilitar el equipo');
  content = content.replace(/Eliminar proveedor/g, 'Inhabilitar proveedor');
  content = content.replace(/eliminar el proveedor/g, 'inhabilitar el proveedor');
  content = content.replace(/Error al eliminar/g, 'Error al inhabilitar');
  content = content.replace(/No se puede eliminar/g, 'No se puede inhabilitar');
  content = content.replace(/permitió la eliminación/g, 'permitió la inhabilitación');

  if (content !== original) {
    fs.writeFileSync(file, content, 'utf8');
    console.log('Updated', file);
  }
});
