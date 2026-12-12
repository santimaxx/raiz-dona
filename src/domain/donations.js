/**
 * Reglas de dominio para registrar donaciones de RAÍZ.
 * Solo contiene datos operativos; nunca almacena datos personales de menores.
 */

export const TIPOS_DONACION = Object.freeze({
  DINERO: "dinero",
  ESPECIE: "especie",
});

export const UNIDADES_VALIDAS = Object.freeze([
  "unidad",
  "kg",
  "g",
  "litro",
  "ml",
  "paquete",
  "bulto",
]);

export function validarDonacion(donacion) {
  if (!donacion || typeof donacion !== "object") {
    throw new TypeError("La donación debe ser un objeto.");
  }

  if (!Object.values(TIPOS_DONACION).includes(donacion.tipo)) {
    throw new Error("El tipo de donación no es válido.");
  }

  if (!Number.isFinite(donacion.cantidad) || donacion.cantidad <= 0) {
    throw new Error("La cantidad debe ser un número mayor que cero.");
  }

  if (donacion.tipo === TIPOS_DONACION.ESPECIE) {
    if (!donacion.articulo?.trim()) {
      throw new Error("La donación en especie necesita un artículo.");
    }
    if (!UNIDADES_VALIDAS.includes(donacion.unidad)) {
      throw new Error("La unidad de medida no está permitida.");
    }
  }

  if (donacion.tipo === TIPOS_DONACION.DINERO && !donacion.moneda) {
    throw new Error("La donación monetaria necesita una moneda.");
  }

  return true;
}

export function normalizarDonacionEnEspecie(datos) {
  const donacion = {
    tipo: TIPOS_DONACION.ESPECIE,
    articulo: String(datos.articulo ?? "").trim(),
    cantidad: Number(datos.cantidad),
    unidad: datos.unidad,
    categoria: String(datos.categoria ?? "general").trim().toLowerCase(),
    valorUnitarioEstimado: datos.valorUnitarioEstimado == null
      ? null
      : Number(datos.valorUnitarioEstimado),
    fechaRegistro: datos.fechaRegistro ?? new Date().toISOString(),
    estado: "recibida",
  };

  validarDonacion(donacion);

  if (
    donacion.valorUnitarioEstimado !== null &&
    (!Number.isFinite(donacion.valorUnitarioEstimado) ||
      donacion.valorUnitarioEstimado < 0)
  ) {
    throw new Error("El valor estimado debe ser cero o positivo.");
  }

  return donacion;
}

export function calcularValorEstimado(donacion) {
  validarDonacion(donacion);

  if (donacion.tipo === TIPOS_DONACION.DINERO) {
    return donacion.cantidad;
  }

  if (donacion.valorUnitarioEstimado === null ||
      donacion.valorUnitarioEstimado === undefined) {
    return null;
  }

  return donacion.cantidad * donacion.valorUnitarioEstimado;
}

export function resumirDonaciones(donaciones) {
  return donaciones.reduce((resumen, donacion) => {
    validarDonacion(donacion);
    resumen.totalRegistros += 1;

    if (donacion.tipo === TIPOS_DONACION.DINERO) {
      resumen.donacionesMonetarias += donacion.cantidad;
    } else {
      const clave = `${donacion.articulo.toLowerCase()}|${donacion.unidad}`;
      resumen.especies[clave] = (resumen.especies[clave] ?? 0) + donacion.cantidad;
      const valor = calcularValorEstimado(donacion);
      if (valor !== null) resumen.valorEspeciesEstimado += valor;
    }

    return resumen;
  }, {
    totalRegistros: 0,
    donacionesMonetarias: 0,
    valorEspeciesEstimado: 0,
    especies: {},
  });
}
