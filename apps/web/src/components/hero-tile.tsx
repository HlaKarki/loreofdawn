import { Link } from "@tanstack/react-router";
import { Img } from "@/components/img";

type HeroTileProps = {
	name: string;
	urlName: string;
	image: string;
	rank: string;
	children?: React.ReactNode;
};

export function HeroTile({ name, urlName, image, rank, children }: HeroTileProps) {
	return (
		<Link
			to="/heroes/$hero"
			params={{ hero: urlName }}
			search={{ rank }}
			className="flex h-full flex-col items-center gap-0.5 rounded-lg py-0.5 pb-1 text-center outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-brand active:bg-accent"
		>
			<Img
				src={image}
				alt=""
				width={64}
				height={64}
				className="aspect-square h-auto w-full max-w-16 rounded-lg bg-muted object-cover"
			/>
			<span className="mt-0.5 line-clamp-2 text-xs leading-tight break-words">{name}</span>
			{children}
		</Link>
	);
}
