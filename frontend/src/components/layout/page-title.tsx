/** The main title of a page. */
export function PageTitle({ children }: { children: React.ReactNode }) {
  return <h1 className="poster text-6xl text-primary dark:text-ice sm:text-7xl">{children}</h1>;
}
