-- Migración: Estructura de Planes de Mantenimiento Preventivo y Tareas de Plan
-- Idempotente: se puede ejecutar varias veces sin generar errores.

-- 1. Agregar columnas complementarias en PlanMantPrev si no existen
ALTER TABLE public."PlanMantPrev"
  ADD COLUMN IF NOT EXISTS "PLMNTPR_fecha_inicio" date NOT NULL DEFAULT CURRENT_DATE,
  ADD COLUMN IF NOT EXISTS "ADM_LEG" integer NULL,
  ADD COLUMN IF NOT EXISTS "PLMNTPR_creado_el" timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_planmntpr_adm_leg ON public."PlanMantPrev"("ADM_LEG");
CREATE INDEX IF NOT EXISTS idx_planmntpr_activo ON public."PlanMantPrev"("PLMNTPR_activo");

-- 2. Agregar columnas para asignación fija de Técnico y Empresa Externa en Tareas_Generica_Plan
ALTER TABLE public."Tareas_Generica_Plan"
  ADD COLUMN IF NOT EXISTS "TEC_LEG" integer NULL,
  ADD COLUMN IF NOT EXISTS "EMPEX_CUIT" bigint NULL;

CREATE INDEX IF NOT EXISTS idx_targenplan_tec_leg ON public."Tareas_Generica_Plan"("TEC_LEG");
CREATE INDEX IF NOT EXISTS idx_targenplan_empex_cuit ON public."Tareas_Generica_Plan"("EMPEX_CUIT");
CREATE INDEX IF NOT EXISTS idx_targenplan_activo ON public."Tareas_Generica_Plan"("TARGENPLAN_activo");
