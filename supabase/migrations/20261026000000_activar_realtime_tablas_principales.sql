-- =========================================================================
-- ACTIVACIÓN DE REALTIME PARA TABLAS PRINCIPALES (PRISMA CMMS)
-- =========================================================================

-- 1. Habilitar REPLICA IDENTITY FULL
-- Permite que Supabase envíe todos los datos completos de la fila tanto en INSERT
-- como en UPDATE y DELETE (evita que lleguen payloads vacíos en actualizaciones).
ALTER TABLE public."Ticket" REPLICA IDENTITY FULL;
ALTER TABLE public."OR" REPLICA IDENTITY FULL;
ALTER TABLE public."Linea_Tarea" REPLICA IDENTITY FULL;
ALTER TABLE public."Linea_Ticket" REPLICA IDENTITY FULL;

-- 2. Vincular las tablas a la publicación de Realtime de Supabase
-- El bloque DO evita errores si alguna tabla ya estaba agregada previamente.
DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public."Ticket";
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;

  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public."OR";
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;

  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public."Linea_Tarea";
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;

  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public."Linea_Ticket";
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;
