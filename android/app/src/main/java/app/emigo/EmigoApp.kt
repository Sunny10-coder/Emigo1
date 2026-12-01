package app.emigo

import android.app.Application

class EmigoApp : Application() {
    lateinit var session: Session
        private set
    lateinit var store: Store
        private set

    override fun onCreate() {
        super.onCreate()
        session = Session(this)
        store = Store(this, Api(session), session)
        Notifier.ensure(this)
    }
}
