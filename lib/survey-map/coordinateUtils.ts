import proj4 from "proj4";

/** רשת ישראל החדשה (ITM) – כפי שמשמשת ב־gisn.tel-aviv.gov.il */
const WGS84 = "EPSG:4326";
const ITM =
  "+proj=tmerc +lat_0=31.73439361111111 +lon_0=35.20451694444445 +k=1.0000067 +x_0=219529.584 +y_0=626907.39 +ellps=GRS80 +towgs84=-48,55,52,0,0,0,0 +units=m +no_defs";

proj4.defs("EPSG:2039", ITM);

/** [lng, lat] WGS84 → [x, y] ITM */
export function wgs84ToItm(lng: number, lat: number): [number, number] {
  const [x, y] = proj4(WGS84, "EPSG:2039", [lng, lat]);
  return [x, y];
}

/** [x, y] ITM → [lng, lat] WGS84 */
export function itmToWgs84(x: number, y: number): [number, number] {
  const [lng, lat] = proj4("EPSG:2039", WGS84, [x, y]);
  return [lng, lat];
}

export function bboxWgs84ToItm(bbox: [number, number, number, number]): [number, number, number, number] {
  const [minLng, minLat, maxLng, maxLat] = bbox;
  const corners = [
    wgs84ToItm(minLng, minLat),
    wgs84ToItm(minLng, maxLat),
    wgs84ToItm(maxLng, minLat),
    wgs84ToItm(maxLng, maxLat),
  ];
  const xs = corners.map((c) => c[0]);
  const ys = corners.map((c) => c[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
