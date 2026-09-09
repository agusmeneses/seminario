-- 1. Eliminar la columna que ya no usaremos
ALTER TABLE public."Equipo" DROP COLUMN IF EXISTS "EQP_validez_garantia";

-- 2. Crear la función
CREATE OR REPLACE FUNCTION fn_calcular_garantia_equipo()
RETURNS TRIGGER AS $$
DECLARE
    meses_suma INT;
BEGIN
    -- Los códigos en la BD son: 0 (6 meses), 1 (12 meses), 2 (18 meses), 3 (24 meses)
    CASE NEW."EQP_tipo_garantia"
        WHEN 0 THEN meses_suma := 6;
        WHEN 1 THEN meses_suma := 12;
        WHEN 2 THEN meses_suma := 18;
        WHEN 3 THEN meses_suma := 24;
        ELSE meses_suma := 0;
    END CASE;

    -- Calcular la fecha de vencimiento sumando los meses a la fecha de compra
    NEW."EQP_fecha_venc_garantia" := NEW."EQP_fecha_compra" + (meses_suma || ' months')::interval;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Crear el trigger
DROP TRIGGER IF EXISTS tr_calculo_garantia_equipo ON "Equipo";
CREATE TRIGGER tr_calculo_garantia_equipo
BEFORE INSERT OR UPDATE ON "Equipo"
FOR EACH ROW
EXECUTE FUNCTION fn_calcular_garantia_equipo();
