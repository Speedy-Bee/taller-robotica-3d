# Guía de instalación (antes de la clase 1)

Hacelo con tiempo: lleva entre 45 y 90 minutos. Si algo no funciona, anotá el mensaje de error y traelo a la mesa de ayuda.

## 1. Entorno de programación de la placa

1. Instalá **Arduino IDE 2** desde https://www.arduino.cc/en/software
2. Abrí *Archivo > Preferencias* y en «URLs adicionales de gestor de placas» pegá:
   `https://espressif.github.io/arduino-esp32/package_esp32_index.json`
3. En *Herramientas > Placa > Gestor de placas*, buscá **esp32** (de Espressif) e instalalo.
4. Elegí la placa **ESP32 Dev Module** (o la que indique el docente para la placa Dragon).

> El docente confirma el entorno exacto de la placa Dragon antes del taller. Si cambia, se avisa en la sección Avisos.

## 2. Driver USB

Conectá la placa con un **cable USB de datos** (los cables que solo cargan no sirven).

- Si en *Herramientas > Puerto* no aparece un puerto nuevo, instalá el driver:
  - **CP210x**: https://www.silabs.com/developers/usb-to-uart-bridge-vcp-drivers
  - **CH340**: buscá «CH340 driver» en el sitio del fabricante de tu sistema operativo.
- En Windows el puerto se llama `COMx`; en Mac, `/dev/cu.usbserial…` o `/dev/cu.SLAB…`.

**Para entregar:** una captura de pantalla donde se vea el puerto de la placa.

## 3. Diseño 3D

- **Tinkercad**: creá una cuenta gratuita en https://www.tinkercad.com (o entrá con el código de clase que te pase el docente).
- **OpenSCAD**: https://openscad.org/downloads.html
- **Slicer**: el que corresponda a las impresoras del taller (se confirma en Avisos).

## 4. Celular

Instalá **nRF Connect for Mobile** (Android o iPhone). Sirve para ver los datos que manda el robot por Bluetooth.

## 5. Navegador y Claude

- Tené **Chrome** o **Edge** actualizado: son los que pueden conectarse al robot por Bluetooth desde una página web.
- Creá tu cuenta en https://claude.ai (hay que ser mayor de 18 años) y probá que podés escribir un mensaje.
