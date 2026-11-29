import { Spinner } from "./spinner";

export default function Loading() {
    return (
        <div className="grid flex-1 place-items-center">
            <Spinner className="size-6 text-muted-foreground" />
        </div>
    );
}
