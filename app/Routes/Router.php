<?php
declare(strict_types=1);

final class Router
{
    private array $auth;
    private array $shared;
    private array $roles;
    private UserModel $users;
    private array $settings;
    private ?array $pageActor=null;

    public function __construct(private readonly Database $db) {
        $this->auth=require __DIR__.'/auth.php';
        $this->shared=require __DIR__.'/shared.php';
        $this->roles=[require __DIR__.'/soc1.php',require __DIR__.'/soc2.php',require __DIR__.'/manager.php'];
        $this->users=new UserModel($db);
        $this->settings=(new SettingController($db))->read();
    }

    public function dispatch(string $method,string $path,array $query,array $body): void {
        $key=$method.' '.$path;
        if (isset($this->auth[$key])) {
            $handler=$this->auth[$key];
            if ($handler==='Auth/login.php') {
                $this->view($handler,null);
                return;
            }
            $auth=new AuthController($this->db,$this->users,new NotificationModel($this->db));
            BaseController::respond(match ($handler) {
                'login'=>$auth->login($body), 'register'=>$auth->register($body),
                'me'=>$auth->me(), 'logout'=>$auth->logout(),
                'health'=>(new ReportController($this->db))->health(),
            });
            return;
        }
        $actor=Authenticate::user($this->users);
        $this->pageActor=$actor;
        $order=$_SESSION['order']??'';
        session_write_close();
        if ($method==='GET' && str_starts_with($path,'/Views/')) {
            $this->page($actor,$path,$query);
            return;
        }
        if ($method==='GET') {
            BaseController::respond($this->read($actor,$path,$query,$order));
            return;
        }
        $this->db->beginTransaction();
        $this->users->lockAccounts();
        $actor=Authenticate::user($this->users);
        $sync=$key==='POST /api/sync';
        if ($sync) {
            [$name,$args]=ValidateRequest::command($body,$actor['id']);
        } else {
            [$name,$id]=$this->endpoint($actor,$key);
            $args=[$id,$name==='patchIncident'?$body:($body['reason']??'')];
        }
        $action=$this->resolve($actor,'commands',$name);
        $result=$this->write($actor,$action,$name,$args);
        $this->db->commit();
        BaseController::respond($sync?['result'=>$result]:$result);
    }

    public function pageErrorContext(): array {
        return ['actor'=>$this->pageActor,'appName'=>(string)($this->settings['app_name']??'SOCipher')];
    }

    private function resolve(array $actor,string $group,string $key): string {
        if (isset($this->shared[$group][$key])) return $this->shared[$group][$key];
        $allowed=[];
        foreach ($this->roles as $map) {
            if (isset($map[$group][$key])) $allowed[$map['role']]=$map[$group][$key];
        }
        ValidateRequest::check($allowed,'Unknown route or command.',404);
        AuthorizeRole::permit($actor,...array_keys($allowed));
        return $allowed[$actor['role']];
    }

    private function endpoint(array $actor,string $key): array {
        ValidateRequest::check(preg_match('~^([A-Z]+ /api/(?:incidents|cases)/)([^/]+)(/history|/escalate)?$~D',$key,$m),'Unknown endpoint.',404);
        return [$this->resolve($actor,'endpoints',$m[1].'{id}'.($m[3]??'')),$m[2]];
    }

    private function page(array $actor,string $path,array $query): void {
        $file=$this->resolve($actor,'pages',$path);
        if (isset($query['incident']) && in_array($file,['SOC1/my-incidents.php','SOC1/resolved-incidents.php','SOC1/escalated-incidents.php','SOC2/investigation.php','SOC2/incident-details.php','Manager/incident-details.php'],true)) {
            $id=$query['incident'];
            ValidateRequest::check(is_string($id),'Invalid incident ID.');
            $case=(new IncidentModel($this->db))->incidents()[$id]??null;
            AuthorizeIncident::read($actor,$case);
            if ($file==='SOC2/investigation.php' && !AuthorizeIncident::owner($actor,$case)) {
                header('Location: /Views/SOC2/incident-details.php?incident='.rawurlencode($id),true,302);
                return;
            }
        }
        $this->view($file,$actor);
    }

    private function view(string $file,?array $actor): void {
        header('Content-Type: text/html; charset=utf-8');
        $appName=BaseController::escape($this->settings['app_name']);
        $timezone=BaseController::escape($this->settings['timezone']);
        $role=$actor?strtolower(AuthorizeRole::folder($actor['role'])):'auth';
        $base=$actor?'/Views/'.AuthorizeRole::folder($actor['role']).'/':'/Views/Auth/';
        require dirname(__DIR__).'/Views/'.$file;
    }

    private function read(array $actor,string $path,array $query,string $order): array {
        if (str_ends_with($path,'/history')) {
            [, $id]=$this->endpoint($actor,'GET '.$path);
            return (new IncidentController($this->db))->history($actor,$id);
        }
        $key=$this->resolve($actor,'reads',$path);
        if ($key==='eventLog') return (new LogController($this->db))->events($query,$actor,$order);
        if ($key==='settings') return $this->settings;
        if ($key==='assets') return (new AssetController($this->db))->index();
        if ($key==='notifications') return (new NotificationController($this->db))->index($actor);
        $investigation=$query['investigation']??'';
        ValidateRequest::check(is_string($investigation),'Invalid investigation.');
        $data=(new ReportController($this->db))->snapshot($actor,$investigation,$order,$this->settings);
        return $key==='snapshot'?$data:$data[$key];
    }

    private function write(array $actor,string $action,string $name,array $args): mixed {
        $first=$args[0]??null;
        $second=$args[1]??null;
        $db=$this->db;
        if(in_array($action,['alert','log'],true)){
            $logId=preg_replace('/^ALT-/','',(string)$first);
            foreach((new IncidentModel($db))->incidents() as $case){
                if(($case['logId']??'')===$logId)AuthorizeIncident::edit($actor,$case,[]);
            }
        }
        return match($action) {
            'password'=>(new UserController($db))->changePassword($actor,$first,$second),
            'profile'=>(new UserController($db))->updateProfile($actor,$first),
            'account'=>(new UserController($db))->manage($actor,$name,$args),
            'readNotice'=>(new NotificationController($db))->markRead($actor['id'],$first),
            'notify'=>(new NotificationController($db))->send($first),
            'sla'=>(new SlaController($db))->update($actor,$first),
            'settings'=>(new SettingController($db))->update($actor,$first),
            'log'=>(new LogController($db))->patch($actor,$first,$second),
            'alert'=>(new AlertController($db))->patch($actor,$first,$second),
            'response'=>(new ResponseController($db))->executeAction($actor,$name,$args),
            'workflow'=>(new InvestigationController($db))->execute($actor,$name,$args,(new SettingController($db))->read()['sla']),
        };
    }
}
