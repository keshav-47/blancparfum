/** Where there is nothing to show: why, in one line, and the way on. */
const Nothing = ({ says, offers, onAccept }: { says: string; offers: string; onAccept: () => void }) => (
  <div className="pb-20 pt-10 font-body text-muted-foreground">
    <p>{says}</p>
    <button type="button" onClick={onAccept} className="mt-2 py-2.5 text-foreground underline underline-offset-4">{offers}</button>
  </div>
);

export default Nothing;
