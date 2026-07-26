/**
 * Rotasi vektor dari device-frame ke world-frame (East-North-Up),
 * menggunakan konvensi Euler angle W3C DeviceOrientation (alpha/beta/gamma).
 *
 * alpha = rotasi sekitar sumbu Z (compass heading), radian
 * beta  = rotasi sekitar sumbu X (tilt depan-belakang), radian
 * gamma = rotasi sekitar sumbu Y (tilt kiri-kanan), radian
 *
 * expo-sensors DeviceMotion.rotation mengikuti konvensi yang sama.
 * Referensi rumus: W3C Device Orientation spec, rotation matrix R = Rz(alpha) * Rx(beta) * Ry(gamma).
 *
 * Catatan: world-frame di sini adalah pendekatan (bukan true geodetic frame),
 * cukup akurat untuk keperluan proyeksi arah-gerak, bukan untuk navigasi presisi tinggi.
 */

export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface DeviceRotation {
  alpha: number; // radian
  beta: number; // radian
  gamma: number; // radian
}

/**
 * Merotasikan vektor akselerasi device-frame ke world-frame.
 * Output: { x: East, y: North, z: Up } dalam m/s^2
 */
export function rotateDeviceToWorld(
  accel: Vector3,
  rotation: DeviceRotation,
): Vector3 {
  const { alpha, beta, gamma } = rotation;

  const ca = Math.cos(alpha);
  const sa = Math.sin(alpha);
  const cb = Math.cos(beta);
  const sb = Math.sin(beta);
  const cg = Math.cos(gamma);
  const sg = Math.sin(gamma);

  // R = Rz(alpha) * Rx(beta) * Ry(gamma)
  const r11 = ca * cg - sa * sb * sg;
  const r12 = -cb * sa;
  const r13 = ca * sg + cg * sa * sb;

  const r21 = cg * sa + ca * sb * sg;
  const r22 = ca * cb;
  const r23 = sa * sg - ca * cg * sb;

  const r31 = -cb * sg;
  const r32 = sb;
  const r33 = cb * cg;

  const { x, y, z } = accel;

  return {
    x: r11 * x + r12 * y + r13 * z, // East
    y: r21 * x + r22 * y + r23 * z, // North
    z: r31 * x + r32 * y + r33 * z, // Up
  };
}

/**
 * Memproyeksikan komponen horizontal (East, North) dari world-frame acceleration
 * ke arah heading kendaraan (derajat compass, 0 = utara, searah jarum jam).
 *
 * Mengembalikan:
 * - forward: akselerasi searah gerak (m/s^2), positif = akselerasi, negatif = pengereman
 * - lateral: akselerasi tegak lurus arah gerak (m/s^2), untuk info G-force menikung
 */
export function projectToHeading(
  worldAccel: Vector3,
  headingDeg: number,
): { forward: number; lateral: number } {
  const headingRad = (headingDeg * Math.PI) / 180;
  const sinH = Math.sin(headingRad);
  const cosH = Math.cos(headingRad);

  // Vektor arah gerak dalam (East, North) = (sin(heading), cos(heading))
  const forward = worldAccel.x * sinH + worldAccel.y * cosH;
  const lateral = worldAccel.x * cosH - worldAccel.y * sinH;

  return { forward, lateral };
}
