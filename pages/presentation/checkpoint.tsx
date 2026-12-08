import { PresentationCheckpointLinkProps, PresentationProps } from "@/const";
import { getPresentationCheckpointLinks, getPresentations, setPresentationCheckpointLinkActive } from "@/lib/http";
import { Box, Button, Container, FormControl, InputLabel, MenuItem, Paper, Select, Stack, Typography } from "@mui/material";
import { useSession } from "next-auth/react";
import { useRouter } from "next/router";
import { useSnackbar } from "notistack";
import { useEffect, useState } from "react";

export default function PresentationCheckpoint() {
    const router = useRouter();
    const { data: session, status } = useSession();
    const { enqueueSnackbar } = useSnackbar();
    const token = session?.user?.access_token;
    const [presentations, setPresentations] = useState<PresentationProps[]>([]);
    const [presentationSelected, setPresentationSelected] = useState("");
    const [checkpoints, setCheckpoints] = useState<PresentationCheckpointLinkProps[]>([]);
    const [loadingPresentations, setLoadingPresentations] = useState(true);
    const [loadingCheckpoints, setLoadingCheckpoints] = useState(false);
    const [checkpointsLoaded, setCheckpointsLoaded] = useState(false);
    const [updatingId, setUpdatingId] = useState<string | null>(null);

    useEffect(() => {
        if (status === "loading") return;
        if (!session) {
            router.replace("/api/auth/signin");
            return;
        }
        if (!token) {
            setLoadingPresentations(false);
            enqueueSnackbar("No se encontró el token de acceso.", { variant: "error" });
            return;
        }

        let cancelled = false;
        setLoadingPresentations(true);
        getPresentations(token).then((response) => {
            if (cancelled) return;
            if (response.error) {
                enqueueSnackbar(response.message || "No se pudieron cargar las presentaciones.", { variant: "error" });
            } else {
                setPresentations(response.data);
            }
        }).catch((error: unknown) => {
            if (!cancelled) {
                enqueueSnackbar(error instanceof Error ? error.message : "No se pudieron cargar las presentaciones.", { variant: "error" });
            }
        }).finally(() => {
            if (!cancelled) setLoadingPresentations(false);
        });
        return () => { cancelled = true; };
    }, [status, session, token, router, enqueueSnackbar]);

    useEffect(() => {
        if (!token || !presentationSelected) return;

        let cancelled = false;
        setLoadingCheckpoints(true);
        setCheckpointsLoaded(false);
        getPresentationCheckpointLinks(token, presentationSelected).then((response) => {
            if (cancelled) return;
            if (response.error || !response.data) {
                enqueueSnackbar(response.message || "No se pudieron cargar los checkpoints.", { variant: "error" });
            } else {
                setCheckpoints(response.data);
                setCheckpointsLoaded(true);
            }
        }).catch((error: unknown) => {
            if (!cancelled) {
                enqueueSnackbar(error instanceof Error ? error.message : "No se pudieron cargar los checkpoints.", { variant: "error" });
            }
        }).finally(() => {
            if (!cancelled) setLoadingCheckpoints(false);
        });
        return () => { cancelled = true; };
    }, [token, presentationSelected, enqueueSnackbar]);

    const handleToggle = async (checkpoint: PresentationCheckpointLinkProps) => {
        if (!token || updatingId !== null) return;
        setUpdatingId(checkpoint._id);
        try {
            const response = await setPresentationCheckpointLinkActive(token, checkpoint._id, !checkpoint.active);
            if (response.error || !response.data) {
                enqueueSnackbar(response.message || "No se pudo actualizar el checkpoint.", { variant: "error" });
                return;
            }
            const updatedCheckpoint = response.data;
            setCheckpoints((current) => current.map((item) => item._id === checkpoint._id ? updatedCheckpoint : item));
            enqueueSnackbar(response.message || "Checkpoint actualizado.", { variant: "success" });
        } catch (error: unknown) {
            enqueueSnackbar(error instanceof Error ? error.message : "No se pudo actualizar el checkpoint.", { variant: "error" });
        } finally {
            setUpdatingId(null);
        }
    };

    return (
        <Container fixed>
            <Box justifyContent="center" alignItems="center" display="flex">
                <Typography variant="h4">Puntos de Control</Typography>
            </Box>
            <br />
            <FormControl fullWidth>
                <InputLabel id="select-presentation-label">Presentación</InputLabel>
                <Select
                    labelId="select-presentation-label"
                    id="select-presentation"
                    value={presentationSelected}
                    label="Presentación"
                    disabled={loadingPresentations || updatingId !== null}
                    onChange={(event) => {
                        setCheckpoints([]);
                        setCheckpointsLoaded(false);
                        setPresentationSelected(event.target.value);
                    }}
                >
                    {presentations.map((presentation) => (
                        <MenuItem key={presentation._id} value={presentation._id}>
                            <Typography variant="body1" sx={{ whiteSpace: "pre-line", wordBreak: "break-word" }}>
                                ({presentation.kind.toUpperCase()}) {presentation.name}
                            </Typography>
                        </MenuItem>
                    ))}
                </Select>
            </FormControl>
            <br />
            <br />
            {loadingCheckpoints && <Typography>Cargando checkpoints...</Typography>}
            {!loadingCheckpoints && checkpointsLoaded && checkpoints.length === 0 && (
                <Typography>No hay checkpoints disponibles para esta presentación.</Typography>
            )}
            <Stack spacing={2}>
                {checkpoints.map((checkpoint) => (
                    <Paper key={checkpoint._id} variant="outlined" sx={{ p: 2 }}>
                        <Stack spacing={1}>
                            <Typography variant="h6">Checkpoint {checkpoint.checkpoint}</Typography>
                            <Typography>Código: {checkpoint.code}</Typography>
                            <Typography>Estado: {checkpoint.active ? "Activo" : "Inactivo"}</Typography>
                            <Typography>Duración mínima: {checkpoint.min_duration}</Typography>
                            <Typography>Inicio: {checkpoint.start_duration}</Typography>
                            <Typography>Fin: {checkpoint.end_duration}</Typography>
                            <Button
                                variant={checkpoint.active ? "outlined" : "contained"}
                                color={checkpoint.active ? "error" : "primary"}
                                disabled={updatingId !== null}
                                onClick={() => handleToggle(checkpoint)}
                            >
                                {updatingId === checkpoint._id ? "Actualizando..." : checkpoint.active ? "Desactivar código" : "Activar código"}
                            </Button>
                        </Stack>
                    </Paper>
                ))}
            </Stack>
        </Container>
    );
}