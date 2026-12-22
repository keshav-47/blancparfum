import { Link } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import SEO from "@/components/SEO";
import { Button } from "@/components/ui/button";

const NotFound = () => (
  <Layout>
    <SEO title="Page not found" noindex />
    <div className="page-width flex min-h-[60vh] flex-col items-start justify-center py-16">
      <h1 className="title-page">Page not found</h1>
      <p className="mt-3 max-w-md font-body text-muted-foreground">This page does not exist any more, or the address has a typing mistake in it.</p>
      <Button asChild size="pill" className="mt-8">
        <Link to="/shop">Go to the shop</Link>
      </Button>
    </div>
  </Layout>
);

export default NotFound;
