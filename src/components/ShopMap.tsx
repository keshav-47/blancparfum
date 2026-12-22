/** Where the shop is, on Google's map. Loaded when it comes near the screen. */
const ShopMap = ({ className }: { className: string }) => (
  <div className={`overflow-hidden rounded-xl bg-secondary ${className}`}>
    <iframe
      title="Map: BLANC PARFUM at The Bansuri Cafe, Meerut"
      src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d436.3623987728469!2d77.63831436459043!3d28.960714398867335!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x390c66bd9cd8cde5%3A0x44475d545c467fb5!2sThe%20Bansuri%20Cafe!5e0!3m2!1sen!2sin!4v1775510235658!5m2!1sen!2sin"
      className="h-full w-full border-0"
      allowFullScreen
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
    />
  </div>
);

export default ShopMap;
