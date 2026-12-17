import { useLogoutMutation } from "../logout/queryHooks";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { setIsAuthenticated } from "@/auth/auth-actions";

const ProtectedPage = () => {
    const queryClient = useQueryClient();
    const navigate = useNavigate();

    const logoutMutation = useLogoutMutation({
        onSuccess: () => {
            setIsAuthenticated(false);
            queryClient.invalidateQueries({ queryKey: ["getUser"] });
            queryClient.setQueryData(["getUser"], null);
            navigate("/");
        },
    });
    return (
        <div className="workspace-page">
            <div className="workspace-panel grid gap-4 p-6">
                <h1 className="text-xl font-semibold">Your session</h1>
                <p className="text-sm text-muted-foreground">You’re signed in to Placement App.</p>
                <div>
                    <Button
                        onClick={() => {
                            logoutMutation.mutate();
                        }}
                    >
                        Logout
                    </Button>
                </div>
            </div>
        </div>
    );
};

export default ProtectedPage;
