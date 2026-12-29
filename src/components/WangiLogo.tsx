const WANGI_LOGO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/media_0b7ad002370d5810e5f655831a01a017_0b7ad002.png`;

const WANGI_LOGIN_LOGO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/media_be27dc23cd02bc79ea08c308b6a1b9ff_be27dc23.png`;

export function WangiLogo({ className = "h-9 w-auto" }: { className?: string }) {
  return (
    <img
      src={WANGI_LOGO_SRC}
      alt="WangI"
      draggable={false}
      className={`object-contain select-none ${className}`}
    />
  );
}

export function WangiLoginLogo({
  className = "h-24 w-24",
}: {
  className?: string;
}) {
  return (
    <img
      src={WANGI_LOGIN_LOGO_SRC}
      alt="WangI"
      draggable={false}
      className={`rounded-[22px] object-contain select-none shadow-md ${className}`}
    />
  );
}
