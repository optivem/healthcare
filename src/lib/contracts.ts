// The shapes that travel over /api.
import type { ClinicDb } from "@/domain/types";

/** What a screen's GET returns. */
export interface ScreenDto<D> { data: D }

/** GET /api/clinic: the whole clinic database, as the viewer left it (the seed until something was changed). PUT /api/clinic replaces it. */
export type ClinicDto = ScreenDto<ClinicDb>;
