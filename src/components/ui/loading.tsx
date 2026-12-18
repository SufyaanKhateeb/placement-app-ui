import { Spinner } from "./spinner";

export default function Loading({ label = "Loading" }: { label?: string }) {
    return (
        <div className="grid w-full flex-1 place-items-center py-5">
            <Spinner aria-label={label} className="size-6 text-muted-foreground" />
        </div>
    );
}
