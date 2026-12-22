import { Skeleton } from "@/components/ui/skeleton";

/**
 * Page skeletons that mirror each route's real layout so the shape stays
 * constant across: route-chunk load (Suspense fallback) → data load → content.
 *
 * Skeleton bodies are CONTENT-ONLY (no navbar/footer): the shell around them is
 * RootLayout, which is already on screen when a route's code or data is loading.
 *
 * index.html draws a copy of each of these before the app itself has loaded (its
 * "pre-mount skeleton"), so that nothing moves when React takes over. Change a
 * shape here and change it there too; src/test/preMountSkeleton.test.tsx fails
 * until the two agree again.
 */

const CONTAINER = "max-w-7xl mx-auto px-4 sm:px-6 md:px-12 lg:px-20";

/** The shape of FragranceGrid: a picture with a name and a price under it, from the left. */
export const ProductGridSkeleton = ({ count = 6 }: { count?: number }) => (
  <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 md:gap-x-7 md:gap-y-14">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i}>
        <Skeleton className="aspect-[3/4] w-full rounded-lg" />
        <Skeleton className="mt-4 h-5 w-28 max-w-full md:mt-5" />
        <Skeleton className="mt-2 h-4 w-20 max-w-full" />
      </div>
    ))}
  </div>
);

export const HomeSkeleton = () => (
  <>
    <Skeleton className="h-[100svh] min-h-[540px] w-full rounded-none md:h-screen" />
    <div className={`${CONTAINER} py-16 md:py-24 space-y-12`}>
      <Skeleton className="h-9 w-72 max-w-[80%]" />
      <ProductGridSkeleton count={4} />
    </div>
  </>
);

export const ShopSkeleton = () => (
  <div className={`${CONTAINER} pt-2 md:pt-10 pb-16 md:pb-24`}>
    <Skeleton className="h-[45px] w-60 md:h-[60px] md:w-80" />
    <div className="mb-6 mt-4 flex h-11 items-center gap-1.5 md:mb-9 md:mt-5">
      {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-[72px] rounded-full" />)}
    </div>
    <ProductGridSkeleton count={6} />
  </div>
);

export const ProductDetailSkeleton = () => (
  <div className={`${CONTAINER} pb-16 md:pb-24 md:pt-4`}>
    <div className="flex h-11 items-center">
      <Skeleton className="h-3 w-28" />
    </div>
    <div className="grid grid-cols-1 items-start md:mt-2 md:grid-cols-2 md:gap-x-12 lg:gap-x-[72px]">
      <Skeleton className="aspect-square w-full rounded-xl" />
      <div className="pt-[22px] md:max-w-[460px] md:pt-6">
        <Skeleton className="h-[45px] w-3/4 md:h-[60px]" />
        <Skeleton className="mt-2 h-4 w-1/2" />
        <div className="mt-6 flex gap-2">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-11 w-20 rounded-full" />)}
        </div>
        <Skeleton className="mt-5 h-12 w-full rounded-full" />
        <div className="mt-8 space-y-3">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </div>
    </div>
  </div>
);

export const CollectionDetailSkeleton = () => (
  <>
    <Skeleton className="h-[50vh] md:h-[60vh] w-full rounded-none" />
    <div className={`${CONTAINER} py-10 sm:py-16 md:py-24`}>
      <ProductGridSkeleton count={6} />
    </div>
  </>
);

export const AboutSkeleton = () => (
  <>
    <Skeleton className="h-[50vh] md:h-[60vh] w-full rounded-none" />
    <div className={`${CONTAINER} grid items-center gap-10 py-16 md:grid-cols-2 md:gap-[72px] md:py-24`}>
      <Skeleton className="aspect-[4/5] w-full rounded-xl" />
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    </div>
  </>
);

export const CartSkeleton = () => (
  <div className={`${CONTAINER} pb-16 md:pb-24 md:pt-4`}>
    <div className="flex h-11 items-center">
      <Skeleton className="h-3 w-32" />
    </div>
    <Skeleton className="mb-6 h-[45px] w-64 md:mb-9 md:h-[60px]" />
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_360px] lg:gap-[72px]">
      <div className="space-y-6">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex gap-4 border-b border-border pb-6">
            <Skeleton className="w-20 sm:w-24 h-24 sm:h-28 rounded-lg flex-shrink-0" />
            <div className="flex-1 space-y-3">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-10 w-28 rounded-full" />
            </div>
            <Skeleton className="h-5 w-16" />
          </div>
        ))}
      </div>
      <div className="space-y-4">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-12 w-full rounded-full mt-4" />
      </div>
    </div>
  </div>
);

export const ProfileSkeleton = () => (
  <div className={`${CONTAINER} pb-16 pt-2 md:pb-24 md:pt-10`}>
    <div className="flex items-center gap-4 mb-10">
      <Skeleton className="w-16 h-16 rounded-full flex-shrink-0" />
      <div className="space-y-2">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-4 w-52" />
      </div>
    </div>
    <div className="flex gap-6 border-b border-border mb-8">
      {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-4 w-24 mb-3" />)}
    </div>
    <div className="space-y-4">
      {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-lg" />)}
    </div>
  </div>
);

/** Generic fallback for simple/static pages (login, legal, contact, admin, etc.). */
export const PageSkeleton = () => (
  <div className={`${CONTAINER} space-y-6 pb-16 pt-2 md:pb-24 md:pt-10`}>
    <Skeleton className="h-[45px] w-64 md:h-[60px] md:w-96" />
    <Skeleton className="h-4 w-full" />
    <Skeleton className="h-4 w-full" />
    <Skeleton className="h-4 w-5/6" />
    <Skeleton className="h-4 w-2/3" />
    <div className="pt-6 space-y-4">
      <Skeleton className="h-12 w-full rounded-lg" />
      <Skeleton className="h-12 w-full rounded-lg" />
    </div>
  </div>
);
