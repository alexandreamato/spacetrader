// O Xcode 27 recusa alvos de pod com IPHONEOS_DEPLOYMENT_TARGET abaixo de 15.0
// (RNSVG e AsyncStorage ainda declaram 12.4/13.4). Este plugin acrescenta ao
// post_install do Podfile um laço que sobe esses alvos para o mínimo do app,
// para que a correção sobreviva a cada `expo prebuild --clean`.
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const MARCA = '# withPodsDeploymentTarget';

module.exports = function withPodsDeploymentTarget(config, minimo = '15.1') {
  return withDangerousMod(config, [
    'ios',
    async (cfg) => {
      const podfile = path.join(cfg.modRequest.platformProjectRoot, 'Podfile');
      let texto = fs.readFileSync(podfile, 'utf8');
      if (!texto.includes(MARCA)) {
        texto = texto.replace(
          /post_install do \|installer\|\n/,
          `post_install do |installer|\n    ${MARCA}\n    installer.pods_project.targets.each do |t|\n      t.build_configurations.each do |bc|\n        atual = bc.build_settings['IPHONEOS_DEPLOYMENT_TARGET']\n        if atual.nil? || Gem::Version.new(atual) < Gem::Version.new('${minimo}')\n          bc.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '${minimo}'\n        end\n      end\n    end\n`
        );
        fs.writeFileSync(podfile, texto);
      }
      return cfg;
    },
  ]);
};
