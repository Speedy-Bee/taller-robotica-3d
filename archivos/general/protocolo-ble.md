# Protocolo Bluetooth común (BLE)

Todos los robots transmiten igual. Así la misma app sirve para cualquiera.

| Elemento | Valor |
|---|---|
| Tecnología | Bluetooth de bajo consumo (BLE) |
| Servicio | Nordic UART `6e400001-b5a3-f393-e0a9-e50e24dcca9e` |
| Característica TX (notificaciones) | `6e400003-b5a3-f393-e0a9-e50e24dcca9e` |
| Característica RX (para mandar órdenes, opcional) | `6e400002-b5a3-f393-e0a9-e50e24dcca9e` |
| Nombre del robot | `SPDB-01` a `SPDB-10`, uno distinto por participante |
| Frecuencia | Una línea por segundo, terminada en salto de línea |
| Formato | `mi=120,md=118,dist=23,bat=7.4` |

- `mi`, `md`: velocidad de cada motor, de -255 a 255
- `dist`: distancia al obstáculo, en cm
- `bat`: tensión de la batería, en volts

## Por qué la línea llega partida
Por defecto, cada notificación BLE lleva hasta 20 bytes. La plantilla del robot manda la línea en trozos de 20 bytes y la app tiene que **acumular el texto hasta el salto de línea** antes de leerla.

## Navegadores
La conexión desde una página web (Web Bluetooth) funciona en **Chrome y Edge de computadora** y en **Chrome de Android**. No funciona en Safari, Firefox ni en el navegador común del iPhone.

Si falla el Bluetooth, la alternativa es leer la misma línea por **cable USB** con Web Serial (también en Chrome o Edge de computadora).
