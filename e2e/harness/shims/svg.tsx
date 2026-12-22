export function Svg(props: React.SVGProps<SVGSVGElement>) {
  return <svg {...props} />;
}
export default Svg;
export const Path = "path";
export function SvgXml({ xml, style, ...props }: React.SVGProps<SVGSVGElement> & { xml: string }) {
  // All XML comes from fixed app icons. Keep their viewBox and presentation attributes.
  const icon = new DOMParser().parseFromString(xml, "image/svg+xml").documentElement;
  icon.setAttribute("width", "100%");
  icon.setAttribute("height", "100%");
  return <svg {...props} style={style} dangerouslySetInnerHTML={{ __html: icon.outerHTML }} />;
}
