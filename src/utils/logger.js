// src/utils/logger.js - VERSION CORRIGÉE

const colors = require('colors');

class Logger {
    info(message, data = {}) {
        console.log(`${new Date().toISOString()} ℹ️ ${colors.cyan(message)}`,
            Object.keys(data).length ? colors.gray(JSON.stringify(data)) : '');
    }

    debug(message, data = {}) {
        if (process.env.NODE_ENV === 'development') {
            console.log(`${new Date().toISOString()} 🔍 ${colors.gray(message)}`,
                Object.keys(data).length ? colors.gray(JSON.stringify(data)) : '');
        }
    }

    success(message, data = {}) {
        console.log(`${new Date().toISOString()} ✅ ${colors.green(message)}`,
            Object.keys(data).length ? colors.gray(JSON.stringify(data)) : '');
    }

    error(message, data = {}) {
        console.log(`${new Date().toISOString()} ❌ ${colors.red(message)}`,
            Object.keys(data).length ? colors.gray(JSON.stringify(data)) : '');
    }

    warn(message, data = {}) {
        console.log(`${new Date().toISOString()} ⚠️ ${colors.yellow(message)}`,
            Object.keys(data).length ? colors.gray(JSON.stringify(data)) : '');
    }

    // ✅ AJOUT DE LA MÉTHODE saga MANQUANTE
    saga(message, data = {}) {
        console.log(`\n${colors.magenta('═══════════════════════════════════════════════════════════════')}`);
        console.log(`${colors.magenta('  ')} ${colors.brightMagenta(message)}`);
        console.log(`${colors.magenta('═══════════════════════════════════════════════════════════════')}`);
        if (Object.keys(data).length) {
            console.log(colors.gray(JSON.stringify(data, null, 2)));
        }
        console.log('');
    }

    // ✅ AJOUT DE LA MÉTHODE step MANQUANTE
    step(message, data = {}) {
        console.log(`  ${colors.blue('⚙️')} ${colors.white(message)}`,
            Object.keys(data).length ? colors.gray(JSON.stringify(data)) : '');
    }

    // ✅ AJOUT DE LA MÉTHODE event MANQUANTE
    event(message, data = {}) {
        console.log(`  ${colors.yellow('📢')} ${colors.white(message)}`,
            Object.keys(data).length ? colors.gray(JSON.stringify(data)) : '');
    }
}

module.exports = new Logger();