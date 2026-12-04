import { mountHero } from "./hero";
import { bindCopyButtons } from "./scripts/copy";

const ignore = () => undefined;

bindCopyButtons();
mountHero().catch(ignore);
