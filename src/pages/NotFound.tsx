import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <main className="px-5 pt-16">
      <p className="numeral text-[7rem] text-primary">404</p>
      <h1 className="mt-4 text-[1.75rem] font-bold">Page not found</h1>
      <p className="mt-2 text-[1.05rem] text-muted-foreground">This page is not on today's calendar.</p>
      <Link to="/home" className="mt-6 inline-flex h-12 items-center rounded-xl bg-primary px-5 font-semibold text-primary-foreground">
        Go to today
      </Link>
    </main>
  );
};

export default NotFound;
