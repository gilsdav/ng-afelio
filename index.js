#!/usr/bin/env node

const { Command } = require('commander');

const { colors } = require('./theme');

const packageJson = require('./package.json');

const { schematics } = require('./collection.json');

const {
  createNewProject,
  // getAngularVersion,
  serveUIKit,
  serveMain,
  generate,
  build,
  buildStyle,
  // generateMocks,
  generateApi,
  regenerateApi,
  checkFiles,
  generateI18n,
  aiStart,
  aiShell,
  aiStop,
  aiRm,
  aiStatus,
  aiExec,
  aiNetworkAllow,
  aiNetworkDeny,
  aiNetworkHosts,
  aiNetworkCaBundle,
  aiNetworkWatch
} = require('./logic');

const { version: ngAfelioVersion } = require('./package.json');

const { getAllArgs } = require('./remainer-args');

const uiKitTypes = require('./models/ui-kit-types.enum');

const version = colors.orange(`
   ++++++      ++++++ +++++++++++++++ ++++++         ++++++ +++++++++++++++   ++++++++++++
   ++++++    +++++++  +++++++++++++++  +++++++     +++++++  +++++++++++++++  +++++++++++++++
   ++++++   ++++++    +++++              ++++++   ++++++    +++++           ++++++     ++++++
+++++++++++++++++     ++++++++++++++      +++++++++++++     ++++++++++++++  +++++++++++
+++++++++++++++       ++++++++++++++        +++++++++       ++++++++++++++   +++++++++++++++
++++++++++++++++      ++++++++++++++         +++++++        ++++++++++++++        +++++++++++
   ++++++  +++++++    +++++                   +++++         +++++           ++++++      +++++
   ++++++    ++++++   +++++++++++++++         +++++         +++++++++++++++  ++++++++++++++++
   ++++++     +++++++ +++++++++++++++         +++++         +++++++++++++++   ++++++++++++++

Angular Development Accelerator: ${packageJson.version}
`);

const program = new Command();

program.configureOutput({
  writeErr: (str) => process.stderr.write(colors.red(str))
});

const runAction = (action) => async (...args) => {
  try {
    await action(...args);
  } catch (error) {
    const message = error?.message || error;
    console.error(colors.red(`Error: ${message}`));
    if (error?.stack && !String(message).includes('devcontainer.js')) {
      // The first frames of ng-keyes are useless; show the rest of the stack
      // so third-party failures (e.g. devcontainer CLI) are diagnosable.
      // Compare with forward slashes: stack frames use backslashes on Windows.
      const isInternalFrame = (line) => {
        const normalized = line.replace(/\\/g, '/');
        return normalized.includes('node:internal/')
          || normalized.includes('/ng-keyes/') || normalized.includes('/ng-afelio/')
          || normalized.includes('/workspace/logic') || normalized.includes('/workspace/index');
      };
      // With a multi-line message, the message itself spans several stack
      // lines: start at the first real frame ("    at ...").
      const stackLines = String(error.stack).split('\n');
      const firstFrame = stackLines.findIndex((l) => /^\s+at\s/.test(l));
      const frames = (firstFrame === -1 ? [] : stackLines.slice(firstFrame))
        .filter((l) => !isInternalFrame(l));
      if (frames.length) console.error(colors.gray(frames.slice(0, 12).join('\n')));
    }
    process.exitCode = 1;
  }
};

program
  .version(version)
  .description(version);

// program.option('-v, --version-full', 'output the version number of ng-keyes and ng');

program
  .command('new <name>')
  .alias('n')
  .description('Generate new Angular project')
  .option('--ui-kit <uiKit>', 'Ui-kit type (' + Object.values(uiKitTypes).slice(1).join(', ') + ').', uiKitTypes.DEFAULT)
  .option('--open-api', 'Is OpenApi project', false)
  .option('--ng-version <ngVersion>', 'Angular version', 'latest')
  .option('--complete <complete>', 'Install every modules', false)
  .option('--ng <ng>', 'Standard Angular CLI options (Only use not available options in ng-keyes) Example: --ng="--commit=false --directory=."')
  .action(runAction(async (name, options) => {
    await createNewProject(name, options.uiKit || false, options.openApi || false, options.ng, options.ngVersion, options.complete);
    console.info(`Please go to new directory "cd ./${name}"`);
  }));

program
  .command('uiServe')
  .alias('us')
  .description('Start UI Kit serve')
  .option('-p, --port <port>', 'Change default port', 5200)
  .option('--ng <ng>', 'Standard Angular CLI options (Only use not available options in ng-keyes) Example: --ng="--open --baseHref=/folder/"')
  .action(runAction(async (options) => {
    await serveUIKit(options.port, options.ng);
  }));

program
  .command('serve [name]')
  .alias('ms')
  .description('Start dev server')
  .option('-e, --env <environment>', 'Change default environment')
  .option('-p, --port <port>', 'Change default port', 4200)
  .option('--ng <ng>', 'Standard Angular CLI options (Only use not available options in ng-keyes) Example: --ng="--open --baseHref=/folder/"')
  .action(runAction(async (name, options) => {
    await serveMain(options.env, options.port, options.ng, name);
  }));

program
  .command('start [name]')
  .alias('s')
  .description('Start all dev tools')
  .option('-e, --env <environment>', 'Change default environment')
  .option('-p, --port <port>', 'Change default port', 4200)
  .option('-u, --ui-port <uiPort>', 'Change default port of ui-kit', 5200)
  .option('--ng <ng>', 'Standard Angular CLI options for dev server (Only use not available options in ng-keyes) Example: --ng="--open --baseHref=/folder/"')
  .option('--ui-ng <uiNg>', 'Standard Angular CLI options for ui-kit server (Only use not available options in ng-keyes) Example: --ng="--open --baseHref=/folder/"')
  .action(runAction(async (name, options) => {
    await Promise.all([serveMain(options.env, options.port, options.ng, name), serveUIKit(options.uiPort, options.uiNg)]);
  }));

const generateCommand = program.command('generate [type] [name]')
generateCommand
  .alias('g')
  .description(`Generates and/or modifies files based on angular schematics`, {
    type: `One type from this list:\n    ${colors.cyan(Object.keys(schematics).filter(name => !name.startsWith('install-') && !name.startsWith('ng-') && !name.startsWith('private-')).join('\n    '))}`,
    name: 'Name of element to generate.'
  })
  .option('-h, --help', 'output help message')
  .allowUnknownOption()
  // .parse(process.argv)
  .action(runAction(async (type, name, options, command) => {
    if (type) {
      await generate(type, name, getAllArgs(command, options.help));
    } else {
      return generateCommand.outputHelp();
    }
  }))

const installCommand = program.command('install [type]');
installCommand
  .alias('i')
  .description(`Add libs from ng-keyes schematics`, {
    type: `One type from this list:\n    ${colors.cyan(Object.keys(schematics).filter(name => name.startsWith('install-')).map(name => name.replace('install-', '')).join('\n    '))}`
  })
  .option('-h, --help', 'output help message')
  .allowUnknownOption()
  // .parse(process.argv)
  .action(runAction(async (type, options, command) => {
    if (type) {
      await generate(`install-${type}`, undefined, getAllArgs(command, options.help));
    } else {
      return installCommand.outputHelp();
    }
  }));

const pluginCommand = program.command('plugin [repo] [name]');
pluginCommand
  .alias('p')
  .description(`Add plugin from ng-keyes schematics`, {
    repo: `One repo name from ${colors.cyan('plugins.repos')} into your ${colors.cyan('ng-keyes.json')} file`,
    name: `The name of one plugin available into this chosen repo`,
  })
  .option('-h, --help', 'output help message')
  .option('-l, --list', 'get the list of plugins from specific repo')
  .option('-i, --ignored-parts <ignoredParts>', 'comma separated list of part names to ignore. Example: search,pagniation')
  .option('-p, --path <path>', 'The path to create the module, relative to project directory. Default: ./shared/modules')
  .allowUnknownOption()
  // .parse(process.argv)
  .action(runAction(async (repo, name, options, command) => {
    if (repo && name) {
      const ignoredParts = options.ignoredParts ? [ '--ignored-parts=' + options.ignoredParts ] : [];
      const path = options.path ? [ '--path=' + options.path ] : [];
      await generate(`private-plugin`, repo, [name, ...ignoredParts, ...path, ...getAllArgs(command, options.help)]);
    } else if (repo && options.list) {
      const { ConnectorBuilder } = require('./schematics/plugin/connector.builder');
      const connector = ConnectorBuilder.build(repo);
      const pluginNames = await connector.getCompatiblePlugins(ngAfelioVersion);
      console.info(`Available plugins:`);
      console.info(`${pluginNames.map(pn => `- ${colors.blue(pn)}`).join('\n')}`);
    } else {
      return pluginCommand.outputHelp();
    }
  }));

program
  .command('build')
  .alias('b')
  .description('Builds your app and places it into the dist folder')
  // .option('-u, --ssr', 'Server Side Rendering / Universal')
  .option('-e, --env <environment>', 'Change default environment', 'production')
  .option('--base-href <href>', 'Base url for the application being built')
  .option('--ng <ng>', 'Standard Angular CLI options (Only use not available options in ng-keyes) Example: --ng="--namedChunks=false --extractLicenses=true"')
  .action(runAction(async (options) => {
    await build(options.env, options.ssr || false, options.baseHref, options.ng);
  }));

program
  .command('style')
  .description('Build style from UI Kit')
  .option('-w, --watch <watch>', 'Folder path to watch. Example: "projects/ui-kit"')
  .action(runAction(async (options) => {
    await buildStyle(options.watch);
  }));

program
  .command('mocks')
  .description('Generate mocks system')
  .action(runAction(async () => {
    await generate('install-mocks');
  }));

program
  .command('api <source>')
  .description('Generates swagger api and models using json or yaml source')
  .option('-n, --name <name>', 'Name of api module', 'api')
  .option('-k, --api-key <apiKey>', 'Key of json or yaml source')
  .option('-x, --extract', 'Extract swagger file to assets. Already done if you use --api-key')
  .option('-r, --regenerate', 'Add this flag to use regenerate mode')
  .option('-s, --api-version <apiVersion>', 'Swagger version (available: 2 or 3)')
  .option('-p, --proxy <proxy>', 'Proxy url to get swagger file')
  .action(runAction(async (source, options) => {
    if (options.regenerate) {
      await regenerateApi(source);
    } else {
      if (!options.apiVersion) {
        console.info(`${colors.blue('No api version given.')} Will use 2.`);
        options.apiVersion = 2;
      }
      await generateApi(source, options.name, options.apiKey, options.extract, options.apiVersion, options.proxy);
    }
  }));

program
  .command('check <type>')
  .description('Check alignement between files (type: environment or i18n)')
  .option('-m, --mainFile <mainFile>', 'Automaticaly align all files with the main.')
  .option('--fix', 'Generate i18n labels based on main file (default is fr.json).')
  .action(runAction(async (type, options) => {
    if (type === 'i18n' && options.fix) {
      await generateI18n(options.mainFile);
    } else if (type === 'environment' || type === 'i18n') {
      await checkFiles(type, options.mainFile);
    } else {
      console.error(`${colors.red(`Type "${type}" does not exist.`)}`);
      process.exitCode = 1;
    }
  }));

const aiCommand = program.command('ai').description('Manage the AI devcontainer');

aiCommand
  .command('start')
  .alias('s')
  .description('Start the AI devcontainer (creates .devcontainer if missing)')
  .action(runAction(async () => {
    await aiStart();
  }));

aiCommand
  .command('shell')
  .alias('sh')
  .description('Open a shell inside the AI devcontainer')
  .action(runAction(async () => {
    await aiShell();
  }));

aiCommand
  .command('stop')
  .alias('st')
  .description('Stop the AI devcontainer')
  .action(runAction(async () => {
    await aiStop();
  }));

aiCommand
  .command('status')
  .alias('stat')
  .description('Show the status of the AI devcontainer')
  .action(runAction(async () => {
    await aiStatus();
  }));

aiCommand
  .command('exec <cmd...>')
  .alias('x')
  .description('Run a command inside the AI devcontainer (e.g. ng-keyes ai exec pi update --all)')
  .allowUnknownOption()
  .action(runAction(async (cmdArgs) => {
    await aiExec(cmdArgs);
  }));

aiCommand
  .command('rm')
  .alias('d')
  .description('Remove the AI devcontainer')
  .option('-f, --force', 'Remove the container even if it is running')
  .action(runAction(async (options) => {
    await aiRm(options.force);
  }));

const aiNetworkCommand = aiCommand.command('network').description('Manage the network gate (whitelist proxy)');

aiNetworkCommand
  .command('allow <hosts...>')
  .description('Add hosts to the whitelist (e.g. registry.npmjs.org, *.github.com)')
  .action(runAction(async (hosts) => {
    await aiNetworkAllow(hosts);
  }));

aiNetworkCommand
  .command('deny [hosts...]')
  .description('Permanently deny hosts (always refused, never prompted). Wildcard: *.example.com')
  .option('-r, --remove', 'lift the permanent deny instead')
  .action(runAction(async (hosts, opts) => {
    await aiNetworkDeny(hosts, { remove: !!opts.remove });
  }));

aiNetworkCommand
  .command('watch')
  .description('Listen for non-whitelisted network requests and answer them (s=session p=permanent n=deny d=deny permanently)')
  .action(runAction(async () => {
    await aiNetworkWatch();
  }));

aiNetworkCommand
  .command('hosts <pairs...>')
  .description('Map local/VPN names to IPs (name=ip), used by container + gate (e.g. intranet.keyes.local=10.20.0.5)')
  .action(runAction(async (pairs) => {
    await aiNetworkHosts(pairs);
  }));

aiNetworkCommand
  .command('ca <url>')
  .description('Build the project CA bundle from a host TLS chain (e.g. https://ghe.keyes.eu)')
  .action(runAction(async (url) => {
    await aiNetworkCaBundle(url);
  }));

program.on('command:*', () => {
  console.error(colors.red('Invalid command: %s') + '\nSee --help for a list of available commands.', program.args.join(' '));
  program.outputHelp(((text) => `Here is how to use this CLI:\n\n${text}`));
  process.exit(1);
});

program.parse(process.argv);

// const options = program.opts();

// if (options.versionFull) {
//   console.info(version);
//   getAngularVersion().then(() => {
//     process.exit();
//   });
// }

// if (!process.argv.slice(2).length) {
//   program.outputHelp(((text) => `Here is how to use this CLI:\n${text}`));
// }
