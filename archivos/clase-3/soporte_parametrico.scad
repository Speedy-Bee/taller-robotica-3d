// Soporte paramétrico de ejemplo para el robot SPDB.
// Cambiá los valores de arriba y presioná F5 (vista previa) o F6 (render) en OpenSCAD.
// Después: Archivo > Exportar > Exportar como STL.

// ---------- Parámetros (en mm) ----------
largo        = 50;   // largo de la base
ancho        = 20;   // ancho de la base
espesor      = 3;    // espesor de la base (mínimo 1.2)
alto_pared   = 25;   // alto de la pared vertical (por ejemplo, para sostener un sensor)
espesor_pared = 3;
diam_tornillo = 3.3; // M3 con holgura
separacion_agujeros = 30; // distancia entre los dos agujeros de la base
diam_sensor  = 16;   // agujero en la pared (por ejemplo, para un sensor ultrasónico)
sep_sensor   = 26;   // separación entre los dos agujeros del sensor (0 = un solo agujero)
$fn = 48;            // suavidad de los círculos

// ---------- Modelo ----------
difference() {
  union() {
    cube([largo, ancho, espesor]);                                   // base
    translate([0, ancho - espesor_pared, 0])
      cube([largo, espesor_pared, alto_pared]);                      // pared
  }
  // agujeros de fijación en la base
  for (x = [-separacion_agujeros / 2, separacion_agujeros / 2])
    translate([largo / 2 + x, (ancho - espesor_pared) / 2, -1])
      cylinder(d = diam_tornillo, h = espesor + 2);
  // agujeros para el sensor en la pared
  for (x = (sep_sensor > 0 ? [-sep_sensor / 2, sep_sensor / 2] : [0]))
    translate([largo / 2 + x, ancho + 1, espesor + (alto_pared - espesor) / 2])
      rotate([90, 0, 0])
        cylinder(d = diam_sensor, h = espesor_pared + 2);
}
