/* menu.js: on phones the floating menu steps aside while you read down and
   returns as soon as you scroll up. Without it the menu simply stays put.
   The homepage does the same in home.js. */
{
  const menu = document.querySelector(".nav");
  let was = scrollY;
  if (menu) addEventListener("scroll", () => {
    const y = Math.max(0, scrollY), by = y - was;
    if (Math.abs(by) < 6) return;
    menu.classList.toggle("is-away", by > 0 && y > 90);
    was = y;
  }, { passive: true });
}
