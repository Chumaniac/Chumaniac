"""Install the reviewed coordinator into the current Mac user's LaunchAgents."""
import argparse
import hashlib
import os
from pathlib import Path
import platform
import plistlib
import shutil
import sys

from auto_release import HOME, PROFILE, require, run

LABEL='io.github.chumaniac.desktop-releases'
FILES=('auto_release.py','release.py','release_assets.py','release_links.py','build.py','versions.json')
ROOT=Path(__file__).resolve().parent


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--enable',action='store_true',help='install and load the 10 minute schedule')
    args=parser.parse_args()
    require(platform.system()=='Darwin' and platform.machine()=='arm64','Apple Silicon required')
    require(sys.version_info[:2]==(3,12),'Use Python 3.12')
    require(run('gh','api','user','--jq','.login')==PROFILE,'Expected the Chumaniac GitHub account')
    require(run(HOME/'node/bin/node','-v')=='v24.17.0' and (HOME/'node/LICENSE').is_file(),'Install Node 24.17.0 with LICENSE')
    for app,filename in [('inkwise-app','requirements.desktop.lock'),('marine-fisheries-app','requirements.local.lock')]:
        lock=ROOT.parent/'projects'/app/filename
        require((HOME/(app+'-python')/'bin/python3').is_file() and
                (HOME/(app+'.lock.sha256')).read_text().strip()==hashlib.sha256(lock.read_bytes()).hexdigest(),
                'Prepare the isolated runtime for '+app)
    os.umask(0o077)
    runner=HOME/'runner/portable'
    runner.mkdir(parents=True,exist_ok=True)
    for name in FILES:
        origin=ROOT/name
        tmp=runner/(name+'.next')
        shutil.copyfile(origin,tmp)
        tmp.replace(runner/name)
    path=':'.join([str(HOME/'node/bin'),str(Path(shutil.which('gh')).parent),str(Path(sys.executable).parent),
                   '/opt/homebrew/bin','/usr/local/bin','/usr/bin','/bin','/usr/sbin','/sbin'])
    config=dict(Label=LABEL,ProgramArguments=[sys.executable,'-u',str(runner/'auto_release.py'),'--apply'],
                WorkingDirectory=str(HOME),EnvironmentVariables=dict(PATH=path,CHUMANIAC_RELEASE_HOME=str(HOME),
                GIT_TERMINAL_PROMPT='0',GH_PROMPT_DISABLED='1',PYTHONDONTWRITEBYTECODE='1'),
                StartInterval=600,ProcessType='Background',StandardOutPath=str(HOME/'releases.log'),
                StandardErrorPath=str(HOME/'errors.log'))
    target=Path.home()/'Library/LaunchAgents'/(LABEL+'.plist')
    target.parent.mkdir(parents=True,exist_ok=True)
    if not args.enable:
        print('Staged coordinator. Schedule unchanged.')
        return
    if target.exists():
        require(plistlib.loads(target.read_bytes())==config,'A different launch agent already exists')
    else:
        with target.open('xb') as stream:
            plistlib.dump(config,stream)
    run('plutil','-lint',target)
    namespace='gui/'+str(os.getuid())
    existing=run('launchctl','list').splitlines()
    if not any(line.split()[-1]==LABEL for line in existing if line.split()):
        run('launchctl','bootstrap',namespace,target)
    run('launchctl','print',namespace+'/'+LABEL)
    print('Enabled',LABEL)


if __name__=='__main__':
    main()
