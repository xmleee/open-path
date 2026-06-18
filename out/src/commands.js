"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.COMMANDS = void 0;
exports.createCommandHandlers = createCommandHandlers;
const markdownLinks_1 = require("./markdownLinks");
exports.COMMANDS = {
    openPathUnderCursor: "open-path.openPathUnderCursor",
};
function createCommandHandlers(host) {
    return {
        async openPathUnderCursor() {
            const context = host.getActiveLinkContext();
            if (!context) {
                host.showWarningMessage("No active text editor");
                return;
            }
            const linkMatch = (0, markdownLinks_1.findBestLinkInLine)(context.lineText, context.cursorCharacter);
            if (!linkMatch) {
                host.showWarningMessage("No target found on the current line");
                return;
            }
            await host.openPath(linkMatch.target, context.documentPath);
        },
    };
}
//# sourceMappingURL=commands.js.map
