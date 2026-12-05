import { CarouselEditor } from "./CarouselEditor";
import { CarouselList } from "./CarouselList";
import { usePathname } from "./router";

export function App() {
  const pathname = usePathname();
  const match = /^\/c\/([a-z0-9-]+)$/.exec(pathname);
  return match ? <CarouselEditor key={match[1]} id={match[1]!} /> : <CarouselList />;
}
